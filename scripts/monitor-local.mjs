// 本地开发：用与 Worker 相同的检测代码，从本机对白名单官网做一次真实检测
// 结果写入 .monitor-cache/website-status.json（不在 dist 内，不会被部署），供 npm run serve 的 /api/website-status 读取
// 用法：npm run monitor:local
// 加 --publish（npm run monitor:update）：同时写入 data/website-status.json，构建时填进测速页表格。
// 两种方式写入的都是实际访问得到的结果；网站上会标明检测时间与“单次检测”。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSite, makeDohResolver, runPool } from '../worker/src/checker.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'targets.json'), 'utf8'));
const cfg = data.config;
const resolve = process.argv.includes('--no-dns') ? null : makeDohResolver();

const publish = process.argv.includes('--publish');
const results = await runPool(data.targets, 4, t => checkSite(t, { resolve, timeoutMs: cfg.timeoutMs, maxRedirects: cfg.maxRedirects, slowMs: cfg.slowMs }));
const payload = {
  schema: 1,
  source: publish ? 'manual' : 'local',
  generatedAt: new Date().toISOString(),
  intervalMinutes: cfg.intervalMinutes,
  staleMinutes: cfg.staleMinutes,
  slowMs: cfg.slowMs,
  region: publish ? '站长电脑（单次检测）' : '本机检测（本地开发预览，未部署）',
  run: { total: results.length, checked: results.filter(r => r.checkedAt).length, skipped: 0 },
  results: results.map(({ skipped, ...r }) => r),
};
fs.mkdirSync(path.join(ROOT, '.monitor-cache'), { recursive: true });
fs.writeFileSync(path.join(ROOT, '.monitor-cache', 'website-status.json'), JSON.stringify(payload, null, 2));
for (const r of results) console.log(`${r.brand.padEnd(6, '　')} ${r.state.padEnd(7)} ${r.label}${r.code ? ` · HTTP ${r.code}` : ''}${r.ms != null ? ` · ${r.ms} ms` : ''}${r.detail ? ` · ${r.detail}` : ''}`);
if (publish) {
  fs.writeFileSync(path.join(ROOT, 'data', 'website-status.json'), JSON.stringify(payload, null, 2) + '\n');
  console.log('已写入 data/website-status.json（构建后显示在测速页）');
}
console.log(`已写入 .monitor-cache/website-status.json（${payload.run.checked} 个品牌完成检测）`);
