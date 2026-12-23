// 生成官网检测白名单 → worker/src/targets.json（Worker 部署时打包，页面构建时读取）
// 检测地址依次取：① data/monitor-overrides.json 人工核实地址；② 资料库品牌章节的“官网”字段；
// ③ 资料库总表标为“已核实”的官网入口，去掉推广参数后的首页（只保留 https://域名/）。
// 带 code 参数的注册链接永远不直接作为检测地址。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cfg from '../site.config.mjs';
import { validateMonitorUrl } from '../worker/src/safety.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const prices = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'prices.json'), 'utf8'));
const overrides = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'monitor-overrides.json'), 'utf8')).sites || {};
const ws = cfg.websiteStatus;

const entryHome = u => { try { return new URL('/', u).href; } catch { return null; } };

const targets = cfg.recommendBrands.map(name => {
  const b = prices.brands[name] || {};
  const meta = cfg.brandMeta[name] || { display: name, slug: name };
  const ov = overrides[name];
  const raw = ov?.monitorUrl || b.officialUrl || (b.linkVerified ? entryHome(b.link) : null);
  const source = ov?.monitorUrl ? '人工核实（data/monitor-overrides.json）' : b.officialUrl ? '资料库“官网”字段' : b.linkVerified ? '资料库已核实的官网入口首页（已去掉推广参数）' : null;
  const t = { id: meta.slug, brand: name, display: meta.display, monitorUrl: null, allowHosts: (ov?.allowHosts || []).map(String), urlSource: source, pendingReason: null };
  if (!raw) { t.pendingReason = '资料库中没有已核实的官网地址'; return t; }
  const v = validateMonitorUrl(raw);
  if (!v.ok) { t.pendingReason = v.reason; return t; }
  t.monitorUrl = v.url;
  return t;
});

const out = {
  generatedFrom: cfg.sourceFile,
  config: { intervalMinutes: ws.intervalMinutes, staleMinutes: ws.staleMinutes, slowMs: ws.slowMs, timeoutMs: ws.timeoutMs, maxRedirects: ws.maxRedirects },
  targets,
};
fs.writeFileSync(path.join(ROOT, 'worker', 'src', 'targets.json'), JSON.stringify(out, null, 2) + '\n');
const ready = targets.filter(t => t.monitorUrl);
console.log(`官网检测白名单：${targets.length} 个品牌，已有检测地址 ${ready.length} 个（${ready.map(t => `${t.display} ${t.monitorUrl}`).join('、') || '无'}），地址待核实 ${targets.length - ready.length} 个`);
