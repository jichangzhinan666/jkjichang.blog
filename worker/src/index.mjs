// JK机场 官网响应状态监测 Worker
// - scheduled（Cron Triggers，默认每 10 分钟）：按白名单检测各品牌官方公开首页，结果写入 KV
// - fetch：只提供只读接口 GET /api/website-status，返回 KV 中的最近一次检测结果
// 接口不接受任何 URL 参数，也不提供手动触发检测的入口，避免被滥用。
import data from './targets.json';
import { checkSite, makeBudget, makeDohResolver, runPool } from './checker.mjs';

const KEY = 'website-status:v1';
const API_PATH = '/api/website-status';

async function detectRegion(budget) {
  if (!budget.take()) return null;
  try {
    const r = await fetch('https://www.cloudflare.com/cdn-cgi/trace', { signal: AbortSignal.timeout(4000) });
    const t = await r.text();
    const colo = (t.match(/^colo=([A-Z]{3})$/m) || [])[1];
    return colo ? `Cloudflare ${colo} 数据中心（服务端检测）` : null;
  } catch { return null; }
}

export async function runChecks(env) {
  const cfg = data.config;
  const targets = data.targets;
  const prev = await env.STATUS_KV.get(KEY, { type: 'json' });
  const prevById = Object.fromEntries((prev?.results || []).map(r => [r.id, r]));
  // 免费版 Workers 每次调用最多 50 个子请求；付费版可在 wrangler.toml 调高 SUBREQUEST_BUDGET
  const budget = makeBudget(Number(env.SUBREQUEST_BUDGET || 45));
  const region = await detectRegion(budget);
  const resolve = env.DNS_CHECK === 'false' ? null : makeDohResolver(fetch);

  // 配额不足时轮换起点，保证每个品牌都能轮到
  const n = targets.length;
  const start = n ? (prev?.cursor || 0) % n : 0;
  const order = targets.map((_, i) => targets[(start + i) % n]);
  const out = await runPool(order, Number(env.CONCURRENCY || 4), t => checkSite(t, {
    take: budget.take, resolve,
    timeoutMs: cfg.timeoutMs, maxRedirects: cfg.maxRedirects, slowMs: cfg.slowMs,
  }));
  const firstSkip = out.findIndex(r => r.skipped);
  const byId = {};
  for (const r of out) {
    if (r.skipped && prevById[r.id]) byId[r.id] = prevById[r.id];   // 未轮到：保留上次真实记录（过期后前端会标注）
    else { const { skipped, ...rest } = r; byId[r.id] = rest; }
  }
  const payload = {
    schema: 1,
    source: 'worker',
    generatedAt: new Date().toISOString(),
    intervalMinutes: cfg.intervalMinutes,
    staleMinutes: cfg.staleMinutes,
    slowMs: cfg.slowMs,
    region,
    cursor: firstSkip >= 0 ? (start + firstSkip) % n : 0,
    run: { total: n, checked: out.filter(r => !r.skipped && r.checkedAt).length, skipped: out.filter(r => r.skipped).length },
    results: targets.map(t => byId[t.id]),
  };
  await env.STATUS_KV.put(KEY, JSON.stringify(payload));
  return payload;
}

const json = (obj, env, status = 200, extra = {}) => new Response(obj === null ? null : JSON.stringify(obj), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=30',
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || 'https://jkjichang.blog',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    ...extra,
  },
});

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runChecks(env));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== API_PATH) return new Response('Not Found', { status: 404 });
    if (request.method === 'OPTIONS') return json(null, env, 204);
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method not allowed' }, env, 405, { Allow: 'GET, HEAD, OPTIONS' });

    // 查询参数一律忽略：缓存键只用路径，刷新按钮只能读取缓存，不能触发检测
    const cacheKey = new Request(url.origin + API_PATH, { method: 'GET' });
    const cache = caches.default;
    const hit = await cache.match(cacheKey);
    if (hit) return hit;

    const payload = await env.STATUS_KV.get(KEY, { type: 'json' });
    const body = payload
      ? { ...payload, serverTime: new Date().toISOString() }
      : { schema: 1, source: 'worker', status: 'pending', results: [], serverTime: new Date().toISOString(), intervalMinutes: data.config.intervalMinutes, staleMinutes: data.config.staleMinutes };
    const res = json(body, env);
    ctx.waitUntil(cache.put(cacheKey, res.clone()));
    return res;
  },
};
