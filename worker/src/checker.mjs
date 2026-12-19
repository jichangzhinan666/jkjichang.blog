// 官网响应状态检测核心：Cloudflare Worker 与本地 Node 脚本共用
// 只对白名单里的官方公开首页发起 GET 请求；不登录、不注册、不支付、不绕过人机验证。
// 响应时间 = 从发出第一个 HTTP 请求到收到最终响应头的耗时（含合法重定向），单位 ms。
import { validateMonitorUrl, isBlockedHostname, isPrivateIPv4, isPrivateIPv6, hostAllowed } from './safety.mjs';

export const DEFAULTS = { timeoutMs: 10000, maxRedirects: 5, slowMs: 2000, sniffBytes: 32768 };
export const STATES = ['ok', 'slow', 'limited', 'error', 'nodata'];
const UA = 'JKJichangSiteStatus/1.0 (+https://jkjichang.blog/speed-test/#status-table)';

// 已识别的人机验证 / 访问限制页面特征（只做识别，不尝试通过）
const CHALLENGE_RE = /challenge-platform|cf-chl-|cf-turnstile|cf_chl_opt|<title>\s*(Just a moment|Attention Required|请稍候|安全验证|人机验证|访问验证)|hcaptcha\.com\/1\/api\.js|static\.geetest\.com|_guard\/auto\.js|ddos-guard/i;

class BudgetError extends Error {}

export function makeBudget(limit) {
  let left = Number.isFinite(limit) ? limit : Infinity;
  return { take: () => (left > 0 ? (left--, true) : false), left: () => left };
}

// 并发池：按原顺序返回结果
export async function runPool(items, concurrency, fn) {
  const out = new Array(items.length);
  let i = 0;
  const worker = async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, worker));
  return out;
}

async function sniff(res, max) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = [];
  let n = 0;
  try {
    while (n < max) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.byteLength; }
  } catch { /* 读取正文失败不影响状态码判断 */ } finally { try { await reader.cancel(); } catch {} }
  const buf = new Uint8Array(Math.min(n, max));
  let off = 0;
  for (const c of chunks) { const take = Math.min(c.byteLength, buf.length - off); buf.set(c.subarray(0, take), off); off += take; if (off >= buf.length) break; }
  return new TextDecoder('utf-8', { fatal: false }).decode(buf);
}

const discard = res => { try { res.body?.cancel(); } catch {} };

function classifyThrown(e) {
  const code = String(e?.cause?.code || e?.code || '');
  const msg = `${code} ${e?.message || ''} ${e?.cause?.message || ''}`;
  if (/ENOTFOUND|EAI_AGAIN|EAI_NONAME|getaddrinfo|DNS|resolve host|name not resolved|NXDOMAIN/i.test(msg)) return { label: '解析失败', detail: 'DNS 解析失败' };
  if (/CERT|SSL|TLS|certificate|self.signed|UNABLE_TO_VERIFY|ERR_TLS|handshake/i.test(msg)) return { label: '证书异常', detail: 'SSL 证书验证失败' };
  if (/TIMEOUT|ETIMEDOUT|timed out/i.test(msg)) return { label: '连接超时', detail: '连接超时' };
  return { label: '访问异常', detail: `连接失败${code ? `（${code}）` : ''}` };
}

/**
 * 检测单个品牌官网
 * @param target { id, brand, monitorUrl, allowHosts?, pendingReason? }
 * @param opts   { fetch?, now?, take?, resolve?, timeoutMs?, maxRedirects?, slowMs? }
 */
export async function checkSite(target, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const fetchImpl = o.fetch || globalThis.fetch;
  const now = o.now || (() => Date.now());
  const take = o.take || (() => true);
  const base = { id: target.id, brand: target.brand };
  const done = (state, label, extra = {}) => ({ ...base, state, label, code: null, ms: null, checkedAt: new Date(now()).toISOString(), detail: '', redirects: 0, ...extra });

  if (!target.monitorUrl) return { ...base, state: 'nodata', label: '地址待核实', code: null, ms: null, checkedAt: null, detail: target.pendingReason || '资料库中没有已核实的官网地址', redirects: 0 };
  const v = validateMonitorUrl(target.monitorUrl);
  if (!v.ok) return { ...base, state: 'nodata', label: '地址待核实', code: null, ms: null, checkedAt: null, detail: v.reason, redirects: 0 };

  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, o.timeoutMs);
  const resolved = new Set();
  const seen = new Set();
  let url = v.url, hops = 0, firstAt = null;
  const elapsed = () => (firstAt === null ? null : Math.max(0, Math.round(now() - firstAt)));

  try {
    for (;;) {
      const u = new URL(url);
      // DNS 预检查（可选）：发现 NXDOMAIN 或解析到内网地址时停止
      if (o.resolve && !resolved.has(u.hostname)) {
        if (!take()) throw new BudgetError();
        resolved.add(u.hostname);
        const d = await o.resolve(u.hostname, ctrl.signal);
        if (d?.nxdomain) return done('error', '解析失败', { detail: `域名 ${u.hostname} 不存在（NXDOMAIN）`, redirects: hops });
        if (d?.addrs?.some(a => isPrivateIPv4(a) || isPrivateIPv6(a))) {
          return hops === 0
            ? { ...base, state: 'nodata', label: '地址待核实', code: null, ms: null, checkedAt: new Date(now()).toISOString(), detail: '域名解析到内网或保留地址，已拒绝检测', redirects: 0 }
            : done('limited', '跳转待核实', { detail: `跳转目标 ${u.hostname} 解析到内网或保留地址，已停止`, redirects: hops });
        }
      }
      if (seen.has(url)) return done('error', '访问异常', { detail: '重定向循环', redirects: hops, ms: elapsed() });
      seen.add(url);
      if (!take()) throw new BudgetError();
      if (firstAt === null) firstAt = now();
      const res = await fetchImpl(url, {
        method: 'GET', redirect: 'manual', signal: ctrl.signal,
        headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'Accept-Language': 'zh-CN,zh;q=0.9' },
      });
      const status = res.status;

      // 重定向：逐跳校验目标
      if (status >= 300 && status < 400 && status !== 304) {
        const loc = res.headers.get('location');
        discard(res);
        if (!loc) return done('error', '访问异常', { code: status, ms: elapsed(), detail: '重定向缺少目标地址', redirects: hops });
        hops++;
        if (hops > o.maxRedirects) return done('error', '访问异常', { code: status, ms: elapsed(), detail: `重定向超过 ${o.maxRedirects} 次`, redirects: hops });
        let next;
        try { next = new URL(loc, url); } catch { return done('limited', '跳转待核实', { code: status, ms: elapsed(), detail: '重定向目标无法解析', redirects: hops }); }
        next.hash = '';
        if (next.protocol !== 'https:') return done('limited', '跳转待核实', { code: status, ms: elapsed(), detail: `跳转到非 HTTPS 地址（${next.host}）`, redirects: hops });
        if (isBlockedHostname(next.hostname)) return done('limited', '跳转待核实', { code: status, ms: elapsed(), detail: '跳转目标为本地、内网、IP 或保留地址，已停止', redirects: hops });
        if (!hostAllowed(next.hostname, v.host, target.allowHosts || [])) return done('limited', '跳转待核实', { code: status, ms: elapsed(), detail: `跳转到未登记的域名 ${next.hostname}`, redirects: hops });
        url = next.href;
        continue;
      }

      // 最终响应：先记录到达响应头的时间，再读少量正文识别验证页
      const ms = elapsed();
      const extra = { code: status, ms, redirects: hops, finalHost: new URL(url).hostname };
      const needBody = (status >= 200 && status < 300) || [401, 403, 429, 503].includes(status);
      const body = needBody ? await sniff(res, o.sniffBytes) : (discard(res), '');
      const challenge = res.headers.get('cf-mitigated') === 'challenge' || CHALLENGE_RE.test(body);

      if (status >= 200 && status < 300) {
        if (challenge) return done('limited', '需要验证', { ...extra, detail: '返回人机验证页面' });
        if (ms > o.slowMs) return done('slow', '响应较慢', { ...extra, detail: `响应耗时超过 ${o.slowMs} ms` });
        return done('ok', '正常访问', extra);
      }
      if ([401, 403, 429].includes(status)) return done('limited', challenge ? '需要验证' : '访问受限', { ...extra, detail: challenge ? '返回人机验证页面' : `HTTP ${status}：访问受限，不代表官网失效` });
      if (status === 503 && challenge) return done('limited', '需要验证', { ...extra, detail: '返回人机验证页面' });
      if (status === 525 || status === 526) return done('error', '证书异常', { ...extra, detail: `HTTP ${status}：SSL 握手或证书验证失败` });
      if (status >= 500 && status <= 599) return done('error', '服务器异常', { ...extra, detail: `HTTP ${status}` });
      return done('error', '访问异常', { ...extra, detail: `HTTP ${status}` });
    }
  } catch (e) {
    if (e instanceof BudgetError) return { ...base, state: 'nodata', label: '暂无数据', code: null, ms: null, checkedAt: null, detail: '本轮检测配额不足，保留上次结果', redirects: hops, skipped: true };
    if (timedOut) return done('error', '连接超时', { detail: `超过 ${o.timeoutMs / 1000} 秒未收到最终响应头`, redirects: hops });
    const c = classifyThrown(e);
    return done('error', c.label, { detail: c.detail, redirects: hops });
  } finally {
    clearTimeout(timer);
  }
}

// DNS over HTTPS（Cloudflare 1.1.1.1）预检查：返回 { nxdomain, addrs }；查询失败返回 null（不影响后续检测）
export function makeDohResolver(fetchImpl = globalThis.fetch, endpoint = 'https://cloudflare-dns.com/dns-query') {
  return async (hostname, signal) => {
    try {
      const r = await fetchImpl(`${endpoint}?name=${encodeURIComponent(hostname)}&type=A`, { headers: { Accept: 'application/dns-json' }, signal });
      if (!r.ok) { discard(r); return null; }
      const j = await r.json();
      if (j.Status === 3) return { nxdomain: true, addrs: [] };
      return { nxdomain: false, addrs: (j.Answer || []).filter(a => a.type === 1 || a.type === 28).map(a => a.data) };
    } catch { return null; }
  };
}
