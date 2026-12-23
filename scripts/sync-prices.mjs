// 从资料库 MD 解析推荐品牌的价格资料 → data/prices.json
// 用法：node scripts/sync-prices.mjs（npm run build 会自动先运行）
// 价格不在页面模板里硬编码：更换资料库后重新构建即可更新全部价格卡片。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cfg from '../site.config.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcPath = path.join(ROOT, 'source-data', cfg.sourceFile);
const lines = fs.readFileSync(srcPath, 'utf8').replace(/^﻿/, '').split(/\r?\n/);

// 1) 切分品牌章节：标题行的下一行是 "=============================="
const sections = [];
for (let i = 1; i < lines.length; i++) {
  if (/^={10,}$/.test(lines[i].trim()) && /机场测评/.test(lines[i - 1])) {
    sections.push({ title: lines[i - 1].trim(), start: i + 1 });
  }
}
sections.forEach((s, i) => { s.end = i + 1 < sections.length ? sections[i + 1].start - 2 : lines.length; s.body = lines.slice(s.start, s.end); });

// 2) 总表中的推广链接与“资料核实”栏
const indexLinks = {};
const indexVerified = {};
for (const l of lines.slice(0, 60)) {
  const m = l.match(/^\|\s*\d+\s*\|\s*([^|]+?)\s*\|\s*(https?:\/\/\S+?)\s*\|\s*([^|]*?)\s*\|/);
  if (!m) continue;
  const n = m[1].replace(/（.*$/, '');
  indexLinks[n] = m[2];
  indexVerified[n] = m[3] === '已核实';
}

const num = s => Number(s);
const toGB = (v, unit) => unit === 'TB' ? Math.round(num(v) * 1000) : num(v);

function parseBrand(name) {
  const sec = sections.find(s => s.title.startsWith(name + '机场测评') || s.title.startsWith(name + '（') || s.title.startsWith(name + ' '));
  if (!sec) return { name, missing: true };
  const body = sec.body;
  const get = re => { for (const l of body) { const m = l.match(re); if (m) return m; } return null; };

  const verify = get(/^资料核实：(.+)$/);
  const checked = verify && verify[1].match(/(\d{4}-\d{2}-\d{2}) 核对/);
  const updated = verify && verify[1].match(/更新日期：(\d{4}-\d{2}-\d{2})/);
  const basis = verify && verify[1].match(/依据([^，,]+)/);
  const link = (get(/^- 推广链接：(\S+)/) || [])[1] || indexLinks[name] || null;
  // 官网入口地址是否已核实：以总表“资料核实”栏为准，且页面使用的链接必须与总表一致
  const linkVerified = !!link && indexVerified[name] === true && link === indexLinks[name];
  const enName = (get(/^- 英文名：(.+)$/) || [])[1] || null;
  // 资料库中明确标注的官方网站（与推广链接分开；多数品牌没有此字段）
  const officialUrl = (get(/^- 官网\s*[:：]\s*(https:\/\/\S+)/) || [])[1] || null;
  const lineType = (get(/^- 线路类型：(.+)$/) || [])[1] || null;
  const regions = (get(/^- 节点地区：(.+)$/) || [])[1] || null;
  const devices = (get(/^- 设备数：(.+)$/) || [])[1] || null;
  const refund = (get(/^- 退款：(.+)$/) || [])[1] || null;
  const payment = (get(/^- 付款方式：(.+)$/) || [])[1] || null;
  const trial = (get(/^- 试用：(.+)$/) || [])[1] || null;

  // 3) 价格章节
  const pStart = body.findIndex(l => /^三、.*套餐与价格/.test(l.trim()));
  const pEnd = body.findIndex((l, i) => i > pStart && /^四、/.test(l.trim()));
  const priceLines = pStart >= 0 ? body.slice(pStart, pEnd > 0 ? pEnd : undefined) : [];

  // 周期套餐块：从 "- 周期套餐：" 到下一个空行
  const plans = [];
  const cStart = priceLines.findIndex(l => /^- 周期套餐/.test(l.trim()));
  if (cStart >= 0) {
    for (let i = cStart + 1; i < priceLines.length; i++) {
      const l = priceLines[i];
      if (!l.trim()) break;
      const m = l.match(/^\s+- (.+?)：([\d.]+)\s*(GB|TB)\/月，(?:月付\s*)?¥([\d.]+)(?:\/月)?(.*)$/);
      if (!m) continue;
      const pname = m[1].trim();
      const rest = m[5] || '';
      const cycles = {};
      for (const c of rest.matchAll(/(季付|半年付|年付|两年付|三年付)\s*¥([\d.]+)/g)) cycles[c[1]] = num(c[2]);
      plans.push({
        name: pname,
        trafficGB: toGB(m[2], m[3]),
        monthly: num(m[4]),
        cycles,
        isStarterPack: /小包|小套餐|试用/.test(pname),
        // 节假日 / 限时开放的套餐：单独标注，不当作常规起价
        isPromo: /限时/.test(pname) || /限时开放/.test(rest),
        note: (rest.match(/（(.+)）/) || [])[1] || null,
      });
    }
  }
  // 长周期补充价格（如 飞V 的 "- 入门方案：季付 ¥71.25｜..."）
  for (const l of priceLines) {
    const m = l.match(/^\s+- (.+?)：((?:季付|半年付|年付).+)$/);
    if (!m) continue;
    const p = plans.find(x => x.name === m[1].trim());
    if (p) for (const c of m[2].matchAll(/(季付|半年付|年付|两年付|三年付)\s*¥([\d.]+)/g)) p.cycles[c[1]] ??= num(c[2]);
  }
  // 年付小包
  const yearlyPacks = [];
  for (const l of priceLines) {
    const m = l.match(/^\s+- (.+?)：([\d.]+)\s*GB\/月，¥([\d.]+)\/年/);
    if (m) yearlyPacks.push({ name: m[1].trim(), trafficGB: num(m[2]), yearly: num(m[3]) });
  }
  const discount = (priceLines.find(l => /^\s+- .*(季付|年付).*折/.test(l) && !/：/.test(l.trim().slice(2, 8))) || '').trim().replace(/^- /, '') || null;

  const cheapest = arr => [...arr].sort((a, b) => a.monthly - b.monthly)[0] || null;
  const starter = cheapest(plans.filter(p => p.isStarterPack && !p.isPromo));
  const regular = cheapest(plans.filter(p => !p.isStarterPack && !p.isPromo));
  const promo = cheapest(plans.filter(p => p.isPromo));
  const entry = cheapest([starter, regular].filter(Boolean));

  return {
    name, enName, title: sec.title, link, linkVerified, officialUrl,
    checkedDate: checked ? checked[1] : null,
    updatedDate: updated ? updated[1] : null,
    basis: basis ? basis[1].trim() : null,
    source: `${cfg.sourceFile}（${name} 章节）`,
    lineType, regions, devices, refund, payment, trial,
    plans, yearlyPacks, discount,
    starterPack: starter, regularFrom: regular, promo, entry,
  };
}

// 推荐排名品牌 + 首页最低价格品牌（可不在排名内）
const brands = Object.fromEntries([...new Set([...cfg.recommendBrands, ...cfg.lowestPriceBrands])].map(n => [n, parseBrand(n)]));

// 校验：缺失字段写入警告，构建时页面显示“待确认”
const warnings = [];
for (const b of Object.values(brands)) {
  if (b.missing) { warnings.push(`${b.name}：资料库中未找到章节`); continue; }
  if (!b.entry) warnings.push(`${b.name}：未解析到月付价格`);
  if (!b.link) warnings.push(`${b.name}：缺少推广链接`);
  if (!b.checkedDate) warnings.push(`${b.name}：缺少价格核对日期`);
}
for (const n of cfg.lowestPriceBrands) {
  if (!brands[n]?.starterPack) warnings.push(`${n}：未解析到入门小包（最低价格卡片将显示待确认）`);
}

// 资料库内全部品牌的最低月付（供报告比对，页面不使用）
const allMonthly = [];
for (const s of sections) {
  const name = s.title.replace(/（.*$/, '').replace(/机场测评.*$/, '').trim();
  for (const l of s.body) {
    const m = l.match(/^\s+- (.+?)：([\d.]+)\s*(GB|TB)\/月，(?:月付\s*)?¥([\d.]+)(?:\/月|｜)/);
    if (m) allMonthly.push({ brand: name, plan: m[1].trim(), trafficGB: toGB(m[2], m[3]), monthly: num(m[4]) });
  }
}
allMonthly.sort((a, b) => a.monthly - b.monthly);

const out = {
  generatedFrom: cfg.sourceFile,
  databaseUpdated: (lines.find(l => /^更新日期：/.test(l)) || '').replace('更新日期：', '').trim() || null,
  brands,
  databaseLowestMonthly: allMonthly.slice(0, 5),
  warnings,
};
fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'data', 'prices.json'), JSON.stringify(out, null, 2));
console.log(`prices.json：${Object.keys(brands).length} 个品牌，警告 ${warnings.length} 条`);
for (const b of Object.values(brands)) {
  if (b.missing) continue;
  console.log(`  ${b.name.padEnd(5, '　')} 入门 ¥${b.entry?.monthly}/${b.entry?.trafficGB}GB（${b.entry?.name}）｜常规 ¥${b.regularFrom?.monthly}/${b.regularFrom?.trafficGB}GB${b.promo ? `｜限时 ¥${b.promo.monthly}/${b.promo.trafficGB}GB（${b.promo.name}）` : ''}｜核对 ${b.checkedDate}｜更新 ${b.updatedDate}`);
}
warnings.forEach(w => console.warn('  ⚠ ' + w));
