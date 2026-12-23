// 官网检测逻辑单元测试：用构造的 HTTP 响应验证状态判断（不访问网络，不写入任何站点数据）
// 结果写入 reports/monitor-test.json，供验收脚本读取。用法：npm run monitor:test
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSite, makeBudget } from '../worker/src/checker.mjs';
import { validateMonitorUrl, isBlockedHostname } from '../worker/src/safety.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { id: 't', brand: '测试', monitorUrl: 'https://www.example-airport.com/' };

// 可控时钟 + 按 URL 返回预设响应的 fetch
function harness(routes, { delay = 0, throwErr = null, hang = false } = {}) {
  let t = 1_000_000;
  const calls = [];
  const fetch = (url, init) => {
    calls.push(url);
    if (hang) return new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    if (throwErr) return Promise.reject(throwErr);
    const r = routes[url];
    if (!r) return Promise.reject(new Error(`unexpected url ${url}`));
    t += r.delay ?? delay;
    return Promise.resolve(new Response(r.body ?? 'ok', { status: r.status ?? 200, headers: r.headers || {} }));
  };
  return { fetch, now: () => t, calls };
}
const redirect = (loc, status = 301) => ({ status, body: null, headers: { location: loc } });

const cases = [];
const test = (name, fn) => cases.push({ name, fn });
const expect = (r, state, label) => {
  if (r.state !== state || (label && r.label !== label)) throw new Error(`期望 ${state}/${label || '*'}，实际 ${r.state}/${r.label}（${r.detail}）`);
};

test('200 且 300 ms → 正常访问', async () => { const h = harness({ [T.monitorUrl]: { delay: 300 } }); const r = await checkSite(T, h); expect(r, 'ok', '正常访问'); if (r.ms !== 300 || r.code !== 200) throw new Error(`ms/code 错误 ${r.ms}/${r.code}`); });
test('200 且 2500 ms → 响应较慢', async () => { const h = harness({ [T.monitorUrl]: { delay: 2500 } }); expect(await checkSite(T, h), 'slow', '响应较慢'); });
test('200 且正好 2000 ms → 正常访问', async () => { const h = harness({ [T.monitorUrl]: { delay: 2000 } }); expect(await checkSite(T, h), 'ok'); });
for (const s of [401, 403, 429]) test(`HTTP ${s} → 访问受限（不判为失效）`, async () => { const h = harness({ [T.monitorUrl]: { status: s, body: 'forbidden' } }); expect(await checkSite(T, h), 'limited', '访问受限'); });
test('403 + Cloudflare 验证页 → 需要验证', async () => { const h = harness({ [T.monitorUrl]: { status: 403, body: '<title>Just a moment...</title><script src="/cdn-cgi/challenge-platform/x"></script>' } }); expect(await checkSite(T, h), 'limited', '需要验证'); });
test('503 + 验证页 → 需要验证', async () => { const h = harness({ [T.monitorUrl]: { status: 503, body: '<div class="cf-turnstile"></div>' } }); expect(await checkSite(T, h), 'limited', '需要验证'); });
test('200 + cf-mitigated: challenge → 需要验证', async () => { const h = harness({ [T.monitorUrl]: { status: 200, headers: { 'cf-mitigated': 'challenge' } } }); expect(await checkSite(T, h), 'limited', '需要验证'); });
for (const s of [404, 410, 400]) test(`HTTP ${s} → 访问异常`, async () => { const h = harness({ [T.monitorUrl]: { status: s } }); expect(await checkSite(T, h), 'error', '访问异常'); });
for (const s of [500, 502, 503, 504]) test(`HTTP ${s} → 服务器异常`, async () => { const h = harness({ [T.monitorUrl]: { status: s, body: 'err' } }); expect(await checkSite(T, h), 'error', '服务器异常'); });
test('HTTP 526 → 证书异常', async () => { const h = harness({ [T.monitorUrl]: { status: 526 } }); expect(await checkSite(T, h), 'error', '证书异常'); });
test('同域名重定向后 200 → 正常访问，耗时含重定向', async () => {
  const h = harness({ [T.monitorUrl]: { ...redirect('/zh/'), delay: 100 }, 'https://www.example-airport.com/zh/': { delay: 200 } });
  const r = await checkSite(T, h); expect(r, 'ok'); if (r.ms !== 300 || r.redirects !== 1) throw new Error(`ms=${r.ms} redirects=${r.redirects}`);
});
test('跳到同站子域名 → 允许', async () => { const h = harness({ [T.monitorUrl]: redirect('https://m.example-airport.com/'), 'https://m.example-airport.com/': {} }); expect(await checkSite(T, h), 'ok'); });
test('重定向循环 → 访问异常', async () => { const h = harness({ [T.monitorUrl]: redirect('https://www.example-airport.com/a'), 'https://www.example-airport.com/a': redirect('https://www.example-airport.com/') }); const r = await checkSite(T, h); expect(r, 'error', '访问异常'); if (!/循环/.test(r.detail)) throw new Error(r.detail); });
test('超过 5 次重定向 → 访问异常', async () => {
  const routes = {}; for (let i = 0; i < 7; i++) routes[i ? `https://www.example-airport.com/${i}` : T.monitorUrl] = redirect(`https://www.example-airport.com/${i + 1}`);
  const r = await checkSite(T, harness(routes)); expect(r, 'error', '访问异常'); if (!/超过 5 次/.test(r.detail)) throw new Error(r.detail);
});
test('跳到其他域名 → 跳转待核实', async () => { const h = harness({ [T.monitorUrl]: redirect('https://unknown-landing.net/') }); expect(await checkSite(T, h), 'limited', '跳转待核实'); });
test('跳到已登记官方域名的子域名 → 正常访问', async () => { const h = harness({ [T.monitorUrl]: redirect('https://sk1.official-alt.net/'), 'https://sk1.official-alt.net/': {} }); expect(await checkSite({ ...T, allowHosts: ['official-alt.net'] }, h), 'ok', '正常访问'); });
test('仅后缀相似的域名不算已登记 → 跳转待核实', async () => { const h = harness({ [T.monitorUrl]: redirect('https://evilofficial-alt.net/') }); expect(await checkSite({ ...T, allowHosts: ['official-alt.net'] }, h), 'limited', '跳转待核实'); });
test('跳到 HTTP → 跳转待核实', async () => { const h = harness({ [T.monitorUrl]: redirect('http://www.example-airport.com/') }); expect(await checkSite(T, h), 'limited', '跳转待核实'); });
test('跳到云元数据地址 → 跳转待核实，且不发出请求', async () => { const h = harness({ [T.monitorUrl]: redirect('https://169.254.169.254/latest/meta-data/') }); const r = await checkSite(T, h); expect(r, 'limited', '跳转待核实'); if (h.calls.length !== 1) throw new Error('对元数据地址发出了请求'); });
test('跳到 localhost → 跳转待核实', async () => { const h = harness({ [T.monitorUrl]: redirect('https://localhost/') }); expect(await checkSite(T, h), 'limited', '跳转待核实'); });
test('DNS 失败（ENOTFOUND）→ 解析失败', async () => { const e = new TypeError('fetch failed'); e.cause = { code: 'ENOTFOUND' }; expect(await checkSite(T, harness({}, { throwErr: e })), 'error', '解析失败'); });
test('证书过期 → 证书异常', async () => { const e = new TypeError('fetch failed'); e.cause = { code: 'CERT_HAS_EXPIRED' }; expect(await checkSite(T, harness({}, { throwErr: e })), 'error', '证书异常'); });
test('连接被拒 → 访问异常', async () => { const e = new TypeError('fetch failed'); e.cause = { code: 'ECONNREFUSED' }; expect(await checkSite(T, harness({}, { throwErr: e })), 'error', '访问异常'); });
test('超过总超时 → 连接超时', async () => { const r = await checkSite(T, { ...harness({}, { hang: true }), timeoutMs: 60 }); expect(r, 'error', '连接超时'); });
test('DoH 返回 NXDOMAIN → 解析失败', async () => { const h = harness({}); const r = await checkSite(T, { ...h, resolve: async () => ({ nxdomain: true, addrs: [] }) }); expect(r, 'error', '解析失败'); if (h.calls.length) throw new Error('不应发出 HTTP 请求'); });
test('解析到内网地址 → 地址待核实，不发请求', async () => { const h = harness({}); const r = await checkSite(T, { ...h, resolve: async () => ({ nxdomain: false, addrs: ['10.0.0.8'] }) }); expect(r, 'nodata', '地址待核实'); if (h.calls.length) throw new Error('对内网地址发出了请求'); });
test('DoH 查询失败 → 继续检测', async () => { const h = harness({ [T.monitorUrl]: {} }); expect(await checkSite(T, { ...h, resolve: async () => null }), 'ok'); });
test('缺少检测地址 → 地址待核实', async () => { expect(await checkSite({ id: 'x', brand: 'x', monitorUrl: null }), 'nodata', '地址待核实'); });
test('配额用完 → 暂无数据并标记 skipped', async () => { const b = makeBudget(0); const r = await checkSite(T, { ...harness({ [T.monitorUrl]: {} }), take: b.take }); expect(r, 'nodata', '暂无数据'); if (!r.skipped || r.checkedAt !== null) throw new Error('应标记 skipped 且无检测时间'); });
test('检测时间来自检测时钟', async () => { const h = harness({ [T.monitorUrl]: { delay: 10 } }); const r = await checkSite(T, h); if (r.checkedAt !== new Date(h.now()).toISOString()) throw new Error(r.checkedAt); });

// 白名单地址校验
const urlCases = [
  ['https://flyv.site', true], ['https://www.example.com/', true],
  ['http://flyv.site/', false], ['https://flyv.site/#/?code=abc', false], ['https://flyv.site/?code=abc', false],
  ['https://localhost/', false], ['https://127.0.0.1/', false], ['https://169.254.169.254/', false], ['https://0x7f.1/', false],
  ['https://[::1]/', false], ['https://10.1.2.3/', false], ['https://intranet.corp/', false], ['https://metadata.google.internal/', false],
  ['https://user:pw@flyv.site/', false], ['https://flyv.site:8443/', false], ['https://2130706433/', false],
];
for (const [u, ok] of urlCases) test(`检测地址校验 ${u} → ${ok ? '允许' : '拒绝'}`, async () => { if (validateMonitorUrl(u).ok !== ok) throw new Error(validateMonitorUrl(u).reason || '应拒绝'); });
test('isBlockedHostname 拒绝 IP 字面量', async () => { if (!isBlockedHostname('8.8.8.8')) throw new Error('应拒绝'); });

// 源码中不得使用随机数
const SRC = ['worker/src/checker.mjs', 'worker/src/index.mjs', 'worker/src/safety.mjs', 'public/assets/website-status.js', 'scripts/monitor-local.mjs'];
test('检测与前端代码不含 Math.random', async () => { const bad = SRC.filter(f => /Math\.random|crypto\.getRandomValues/.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))); if (bad.length) throw new Error(bad.join(',')); });

const results = [];
for (const c of cases) {
  try { await c.fn(); results.push({ name: c.name, pass: true }); }
  catch (e) { results.push({ name: c.name, pass: false, error: e.message }); }
}
const passed = results.filter(r => r.pass).length;
fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'reports', 'monitor-test.json'), JSON.stringify({ ranAt: new Date().toISOString(), passed, total: results.length, results }, null, 2));
for (const r of results.filter(r => !r.pass)) console.log(`❌ ${r.name} — ${r.error}`);
console.log(`官网检测单元测试：${passed}/${results.length} 通过`);
if (passed !== results.length) process.exitCode = 1;
