// JK机场 静态站点生成器（零依赖）：data/*.json → dist/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cfg from '../site.config.mjs';
import { esc, yuan, gb, imageSize } from './lib/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PUB = path.join(ROOT, 'public');
const prices = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'prices.json'), 'utf8'));
const tests = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'speedtests.json'), 'utf8'));
const CSS = fs.readFileSync(path.join(PUB, 'assets', 'site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '');

const P = prices.brands;
for (const t of tests.latency) t.avg = Number(t.avg).toFixed(1);
const LAT = Object.fromEntries(tests.latency.map(t => [t.brand, t]));
const BW = tests.bandwidth;
const M = n => cfg.brandMeta[n] || { display: n, slug: n };
const D = n => M(n).display;
const U = p => cfg.url + p;
const UPDATED = cfg.siteUpdated;
const brandsWithTest = cfg.recommendBrands.filter(n => LAT[n]);
const brandsNoTest = cfg.recommendBrands.filter(n => !LAT[n]);
const RANKED = cfg.recommendBrands.length;
const RANK = n => cfg.recommendBrands.indexOf(n) + 1;
const rankTag = n => RANK(n) ? `<span class="rank${RANK(n) > 3 ? ' r2' : ''}" title="推荐排名第 ${RANK(n)} 名">No.${RANK(n)}</span>` : '';
const RANK_NOTE = '推荐排名为 JK机场站长编辑排序，不是测速成绩排名，也不做星级评分；不同日期与环境的测速数据不能直接比较。';
const homeCards = cfg.recommendBrands.slice(0, cfg.homeCardCount || 8);
const homeRest = cfg.recommendBrands.slice(cfg.homeCardCount || 8);
const testsByTime = [...tests.latency].sort((a, b) => a.slot.localeCompare(b.slot));

// ---------- 价格派生值（全部来自 prices.json） ----------
const lowest = cfg.lowestPriceBrands.map(n => P[n]).filter(b => b?.starterPack);
const lowestMonthly = lowest.length ? Math.min(...lowest.map(b => b.starterPack.monthly)) : null;
const recMinBrand = cfg.recommendBrands.filter(n => P[n]?.entry).sort((a, b) => P[a].entry.monthly - P[b].entry.monthly)[0];
const recMin = recMinBrand ? P[recMinBrand].entry.monthly : null;
const promos = cfg.recommendBrands.filter(n => P[n]?.promo);
const promoText = promos.map(n => `${D(n)}另有「${P[n].promo.name}」${yuan(P[n].promo.monthly)}/月（${gb(P[n].promo.trafficGB)}，限时开放，不作为常规价格）`).join('；');
const regulars = cfg.recommendBrands.map(n => P[n]?.regularFrom).filter(Boolean);
const regMin = Math.min(...regulars.map(r => r.monthly)), regMax = Math.max(...regulars.map(r => r.monthly));
const starterGB = lowest.map(b => b.starterPack.trafficGB);
const checkedDates = [...new Set(cfg.recommendBrands.map(n => P[n]?.checkedDate).filter(Boolean))];

// ---------- 状态 ----------
function status(name) {
  const t = LAT[name];
  if (!t) return { cls: 's-gray', label: '暂无测试数据', short: '无测试数据', badge: '无测试数据' };
  if (t.ok === 0) return { cls: 's-red', label: '本次测试没有响应', short: '无响应', badge: '无响应' };
  if (t.timeout > 0) return { cls: 's-orange', label: `部分节点超时（${t.timeout} 个）`, short: '部分超时', badge: `部分超时 ${t.timeout} 个` };
  return { cls: 's-green', label: '本次测试全部有响应', short: '全部响应', badge: '全部响应' };
}
const legend = `<div class="legend" aria-label="状态颜色说明">
<span><i class="dot s-green"></i>绿色：本次测试节点全部有响应</span>
<span><i class="dot s-orange"></i>橙色：部分节点超时</span>
<span><i class="dot s-red"></i>红色：本次测试没有响应</span>
<span><i class="dot s-gray"></i>灰色：没有测试数据</span></div>`;

// ---------- 图片 ----------
function img(t, { lazy = true, thumb = false } = {}) {
  const file = path.join(PUB, 'images', 'speed', t.image.out);
  if (!fs.existsSync(file)) return null;
  const { w, h } = imageSize(file);
  const src = `/images/speed/${t.image.out}`;
  const alt = t.rows
    ? `${D(t.brand)} 机场推荐测速截图：Cloudflare Speed Test 带宽测试，新加坡/日本/美国/香港四节点下载、上传、延迟、抖动与丢包（北京时间 ${t.slot}，${t.date}）`
    : `${D(t.brand)} 机场推荐测速截图：北京时间 ${t.slot} 节点延迟测试，${t.ok}/${t.nodes} 个节点响应，平均延迟 ${t.avg} ms（测试日期 ${t.date}）`;
  return { src, w, h, alt, tag: `<img src="${src}" alt="${esc(alt)}" width="${w}" height="${h}"${lazy ? ' loading="lazy"' : ''} decoding="async"${thumb ? '' : ''}>` };
}

// ---------- 布局 ----------
const NAV = [['/', '首页'], ['/airport-recommend/', '机场推荐'], ['/speed-test/', '测速与网络状态'], ['/about/', '关于本站']];
const ORG = { '@type': 'Organization', '@id': U('/#org'), name: cfg.name, url: U('/'), logo: { '@type': 'ImageObject', url: U('/images/logo-512.png'), width: 512, height: 512 } };

function layout({ path: p, title, description, body, jsonld = [], crumbs = null, ogType = 'website', noindex = false }) {
  const canonical = U(p);
  const crumbLd = crumbs && { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: U(u) })) };
  const ld = [...jsonld, crumbLd].filter(Boolean);
  const crumbHtml = crumbs ? `<nav class="crumb" aria-label="面包屑"><ol>${crumbs.map(([n, u], i) => i === crumbs.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>`).join('')}</ol></nav>` : '';
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${cfg.name}">
<meta property="og:locale" content="${cfg.locale}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${U('/images/og-jkjichang.png')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="JK机场：2026—2027机场推荐速览">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#245BDB">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>${CSS}</style>
${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">跳到正文</a>
<header class="top"><div class="wrap">
<a class="logo" href="/" aria-label="JK机场 首页"><i>JK</i>JK机场</a>
<nav class="nav" aria-label="主导航">${NAV.map(([u, n]) => `<a href="${u}"${u === p ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
</div></header>
<main id="main" class="wrap">
${crumbHtml}
${body}
</main>
${footer()}
</body>
</html>
`;
}

function footer() {
  return `<footer class="foot"><div class="wrap">
<div class="cols">
<section><h2>JK机场</h2><p>JK机场（jkjichang.blog）是专注机场推荐的轻量资讯站，把 2026—2027 机场推荐品牌的入门价格、节点测速截图与网络状态记录整理在少数几个页面里，方便快速查看。</p>
<nav aria-label="页尾导航">${NAV.map(([u, n]) => `<a href="${u}">${n}</a>`).join('')}</nav></section>
<section><h2>资料来源与测速说明</h2><p>价格来自《机场资料库（34 家）》${esc(prices.databaseUpdated || '')} 版，各品牌价格核对日期见对应卡片；测速截图来自站长提供的原始记录。节点延迟不等于下载速度，单次响应率不等于长期在线率，不同日期与网络环境的数据不做速度排名。</p></section>
<section><h2>推广链接披露</h2><p>本站部分机场推荐页面包含推广链接。通过相关链接注册或购买，本站可能获得推广佣金，但不会因此增加用户购买价格。测试图片与部分品牌资料来自站长提供的原始记录及资料整理，不代表持续性能保证，也不构成品牌官方认证。</p></section>
</div>
<p class="copy">更新时间：<time datetime="${UPDATED}">${UPDATED}</time> · © 2026 JK机场 · 实际价格以品牌结算页为准</p>
</div></footer>`;
}

const secHead = (no, id, h2, intro) => `<div class="sec-h">${no ? `<span class="no">${no}</span>` : ''}<h2 id="${id}">${h2}</h2></div>${intro ? `<p class="sec-intro">${intro}</p>` : ''}`;
const aff = (name, label) => P[name]?.link ? `<a class="btn sm" href="${esc(P[name].link)}" target="_blank" rel="sponsored nofollow noopener">${label || `前往${esc(D(name))}官网`}<span class="meta" style="color:inherit;opacity:.8">（推广链接）</span></a>` : `<span class="tag t-gray">推广链接待确认</span>`;
const srcLine = b => `价格核对 ${esc(b.checkedDate || '待确认')} · 资料更新 ${esc(b.updatedDate || '待确认')} · 来源：机场资料库（${esc(b.name)}章节）`;

// ---------- 共用模块 ----------
function lowestCards() {
  return cfg.lowestPriceBrands.map(n => {
    const b = P[n];
    if (!b?.starterPack) return `<article class="card price-card"><div class="brand">${esc(D(n))}</div><div class="big">待确认</div><p class="meta">资料库中未找到入门小包价格</p></article>`;
    const s = b.starterPack, r = b.regularFrom;
    return `<article class="card price-card">
<div class="brand">${esc(D(n))} <span class="tag t-price">入门小包</span></div>
<div class="big">${yuan(s.monthly)}<small>/月</small></div>
<div class="traffic">${gb(s.trafficGB)}/月 · ${esc(s.name)}</div>
<div class="reg">常规套餐 <b>${yuan(r?.monthly)}/月起</b> · ${esc(r?.name || '')} ${r ? gb(r.trafficGB) + '/月' : ''}</div>
<p class="meta">${srcLine(b)}</p>
<div>${aff(n)}</div>
</article>`;
  }).join('');
}

// ---------- 前 N 名价格优势（全部由 prices.json 计算，不手写） ----------
const CYCLE_MONTHS = { 季付: 3, 半年付: 6, 年付: 12, 两年付: 24, 三年付: 36 };
const money = v => '¥' + Number(v.toFixed(2));
const perGBv = p => p.monthly / p.trafficGB;
const gbPrice = p => '¥' + perGBv(p).toFixed(2);
const priceTop = cfg.recommendBrands.slice(0, cfg.priceTopCount || 9).filter(n => P[n]?.entry);
function priceFacts(n) {
  const b = P[n], e = b.entry;
  // 入门套餐最划算的长周期（折合月价低于月付才算）
  const cyc = Object.entries(e.cycles || {}).map(([k, v]) => ({ k, v, m: v / CYCLE_MONTHS[k] })).filter(c => CYCLE_MONTHS[c.k] && c.m < e.monthly - 0.001).sort((a, c) => a.m - c.m)[0] || null;
  // 每 GB 最便宜的常规套餐
  const bulk = b.plans.filter(p => !p.isPromo && !p.isStarterPack).sort((a, c) => perGBv(a) - perGBv(c))[0] || null;
  const ypack = [...b.yearlyPacks].sort((a, c) => a.yearly - c.yearly)[0] || null;
  const maxGB = Math.max(...b.plans.filter(p => !p.isPromo).map(p => p.trafficGB));
  return { b, e, cyc, bulk: bulk && bulk !== e ? bulk : null, ypack, maxGB };
}
const FACTS = Object.fromEntries(priceTop.map(n => [n, priceFacts(n)]));
// 前 N 名之间的价格亮点（并列时都标注）
const HL = Object.fromEntries(priceTop.map(n => [n, []]));
const mark = (label, val, better = 'min') => {
  const vals = priceTop.map(n => [n, val(FACTS[n])]).filter(([, v]) => Number.isFinite(v));
  if (vals.length < 2) return;
  const best = (better === 'min' ? Math.min : Math.max)(...vals.map(x => x[1]));
  vals.filter(([, v]) => Math.abs(v - best) < 1e-9).forEach(([n]) => HL[n].push(label));
};
const TOPN = `前 ${priceTop.length} 名`;
mark(`${TOPN}月付起价最低`, f => f.e.monthly);
mark(`${TOPN}入门流量最多`, f => f.e.trafficGB, 'max');
mark(`${TOPN}入门每 GB 最低`, f => perGBv(f.e));
mark(`${TOPN}长周期折合月价最低`, f => f.cyc ? f.cyc.m : NaN);
mark(`${TOPN}年付小包最便宜`, f => f.ypack ? f.ypack.yearly : NaN);
mark(`${TOPN}大流量每 GB 最低`, f => f.bulk ? perGBv(f.bulk) : NaN);

function topPriceCards() {
  return priceTop.map(n => {
    const { b, e, cyc, bulk, ypack, maxGB } = FACTS[n];
    const adv = [
      `月付起价：「${esc(e.name)}」${yuan(e.monthly)}/月含 ${gb(e.trafficGB)}，约 ${gbPrice(e)}/GB`,
      cyc && `长周期：${cyc.k} ${yuan(cyc.v)}，折合 ${money(cyc.m)}/月，比月付每月省 ${money(e.monthly - cyc.m)}`,
      bulk && `大流量：「${esc(bulk.name)}」${gb(bulk.trafficGB)}/月 ${yuan(bulk.monthly)}，约 ${gbPrice(bulk)}/GB`,
      ypack && `年付小包：「${esc(ypack.name)}」${yuan(ypack.yearly)}/年（${gb(ypack.trafficGB)}/月），折合 ${money(ypack.yearly / 12)}/月`,
    ].filter(Boolean);
    return `<article class="card price-card top-price" id="price-${M(n).slug}">
<div class="brand">${rankTag(n)}${esc(D(n))}</div>
<div class="big">${yuan(e.monthly)}<small>/月起</small></div>
<div class="traffic">${gb(e.trafficGB)}/月 · ${esc(e.name)} · 最高 ${gb(maxGB)}/月</div>
${HL[n].length ? `<div class="hl">${HL[n].map(h => `<span class="tag t-price">${esc(h)}</span>`).join('')}</div>` : ''}
<ul class="adv" aria-label="${esc(D(n))}价格优势">${adv.map(a => `<li>${a}</li>`).join('')}</ul>
<p class="meta">价格核对 ${esc(b.checkedDate || '待确认')} · 来源：机场资料库（${esc(b.name)}章节）</p>
<div class="acts">${aff(n)}</div>
</article>`;
  }).join('');
}

function brandCards(list = cfg.recommendBrands) {
  return list.map(n => {
    // 价格已在“最低价格”模块的价格卡片展示，这里只放线路、节点、设备与测试资料，不重复价格
    const b = P[n], t = LAT[n];
    const short = (v, re) => v ? esc(v.replace(/（[^）]*）/g, '').split(re)[0].trim()) : '待确认';
    const test = t
      ? `<a href="/speed-test/#${M(n).slug}">测试资料：${esc(t.slot)} · ${t.ok}/${t.nodes} 响应 · 平均 ${t.avg} ms →</a>`
      : `<span class="meta">测试资料：暂无（待补资料）</span>`;
    const priceLink = priceTop.includes(n) ? `<a href="#price-${M(n).slug}">价格优势见上方价格卡片 ↑</a>` : `<a href="/airport-recommend/#${M(n).slug}">查看套餐价格 →</a>`;
    return `<article class="card brand-card">
<h3>${rankTag(n)}${esc(D(n))} ${t ? '<span class="tag t-test">有测试资料</span>' : '<span class="tag t-gray">暂无测试</span>'}</h3>
<dl class="facts-dl">
<dt>线路</dt><dd>${short(b?.lineType, /[，,；;]/)}</dd>
<dt>节点</dt><dd>${short(b?.regions, /[；;]/)}</dd>
<dt>设备</dt><dd>${short(b?.devices, /[，,；;]/)}</dd>
</dl>
<p class="test">${test}</p>
<p class="test">${priceLink}</p>
<div class="acts">${aff(n, '官网')}<a class="btn sm ghost" href="/airport-recommend/#${M(n).slug}">套餐详情</a></div>
</article>`;
  }).join('');
}

function shotCards() {
  return testsByTime.map(t => {
    const im = img(t);
    const media = im ? `<a class="thumb" href="${im.src}" aria-label="查看${esc(D(t.brand))}完整测速截图">${im.tag}</a>` : `<div class="textonly">暂无原图，以下为文字数据</div>`;
    return `<figure class="shot">
${media}
<figcaption><strong>${esc(D(t.brand))} · ${esc(t.slot)}</strong>
<div class="kv"><span>响应 <b>${t.ok}/${t.nodes}</b></span><span>响应率 <b>${t.rate}</b></span><span>平均延迟 <b>${t.avg} ms</b></span></div>
<div class="meta">测试日期：${esc(t.date)} · 北京时间 · 来源：${esc(t.source)}${t.image.watermark ? `（图中水印 ${esc(t.image.watermark)} 为原始数据整理方）` : ''}</div>
<a href="/speed-test/#${t.slug}">地区明细与超时节点 →</a></figcaption>
</figure>`;
  }).join('');
}

function restTable(list) {
  const rows = list.map(n => {
    const b = P[n], t = LAT[n];
    return `<tr><td class="num">${RANK(n)}</td><td><a href="/airport-recommend/#${M(n).slug}">${esc(D(n))}</a></td><td class="num">${priceTop.includes(n) ? `<a href="#price-${M(n).slug}">见上方 ↑</a>` : b?.entry ? `${yuan(b.entry.monthly)} / ${gb(b.entry.trafficGB)}` : '待确认'}</td><td>${esc(b?.lineType ? b.lineType.split(/[（(；;，,]/)[0] : '—')}</td><td>${t ? `<a href="/speed-test/#${M(n).slug}">${esc(t.slot)}</a>` : '暂无'}</td><td>${P[n]?.link ? `<a href="${esc(P[n].link)}" target="_blank" rel="sponsored nofollow noopener">官网（推广链接）</a>` : '—'}</td></tr>`;
  }).join('');
  return `<div class="tbl"><table><thead><tr><th class="num">排名</th><th>品牌</th><th class="num">月付起价 / 流量</th><th>线路</th><th>测试资料</th><th>链接</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function statusCards(list = cfg.recommendBrands) {
  return list.map(n => {
    const t = LAT[n], s = status(n);
    const v = (x, unit = '') => t ? `${x}${unit}` : '待补资料';
    return `<article class="card status-card ${s.cls}">
<div class="head"><b>${esc(D(n))}</b><span class="badge" title="${s.label}"><i class="dot"></i>${s.badge}</span></div>
<dl>
<dt>测试日期</dt><dd>${v(esc(t?.dateShort))}</dd>
<dt>测试时段</dt><dd>${v(t?.slot)}</dd>
<dt>节点总数</dt><dd>${v(t?.nodes)}</dd>
<dt>成功响应</dt><dd>${v(t?.ok)}</dd>
<dt>超时数量</dt><dd>${v(t?.timeout)}</dd>
<dt>响应率</dt><dd>${v(t?.rate)}</dd>
<dt>平均延迟</dt><dd>${v(t?.avg, ' ms')}</dd>
</dl></article>`;
  }).join('');
}

// ---------- FAQ ----------
const faqs = [
  ['2026—2027机场推荐应该怎么看？', `先确认套餐价格和每月流量够不够用，再看节点地区是否覆盖自己常用的地区，然后看测速截图的测试时段、日期和响应率，最后确认付款周期与退款规则。JK机场的推荐排名共 ${RANKED} 个品牌，为站长编辑排序，不是测速成绩排名；其中 ${brandsWithTest.length} 个品牌有节点测试截图。`],
  ['机场推荐是否应该优先考虑价格？', `价格是门槛，不是唯一标准。${lowest.map(b => D(b.name)).join('、')}的 ${yuan(lowestMonthly)}/月 是入门小包，每月只有 ${starterGB.join('–')} GB，适合先试用；推荐排名内品牌的常规套餐 ${yuan(regMin)}–${yuan(regMax)}/月起，流量更多。建议先月付试用，确认高峰时段可用后再考虑长周期。`],
  ['机场节点延迟是什么意思？', '节点延迟是客户端向节点发出测试请求到收到响应所用的时间，单位是毫秒（ms），数值越低响应越快。它反映的是响应速度，不等于下载速度；下载、上传、抖动和丢包需要用带宽测速工具（例如 Cloudflare Speed Test）单独测量。'],
  ['节点在线率是否等于长期稳定？', '不等于。本站的响应率来自单次测试，只说明在那个日期和时段有多少节点返回了延迟。长期稳定需要在不同日期、不同时段持续多次测试才能判断，所以本站把这类数据称为“最近一次测试记录”。'],
  ['机场最低价格应该如何比较？', '比较时同时看月付价格、每月流量、是否属于入门小包、长周期折扣和设备限制。例如同样 ¥15/月，可信云是 60 GB、快狸是 50 GB；常规套餐两者分别为 ¥25/月（150 GB）和 ¥22/月（100 GB）。实际价格以品牌结算页为准。'],
  ['机场推荐测速截图多久更新一次？', `没有固定周期：收到站长提供的新截图并核对后更新，每张截图都标注测试日期与时段。目前最近一次记录是灵动云 2026-11-29 晚高峰测试，其余 5 张截图的测试日期在 2026-11-30 至 2026-12-02 之间。`],
];
// 防止 FAQ 中的示例价格与资料库脱节
{
  const k = P['可信云'], q = P['快狸'];
  const ok = k?.starterPack?.monthly === 15 && k.starterPack.trafficGB === 60 && q?.starterPack?.monthly === 15 && q.starterPack.trafficGB === 50 && k.regularFrom?.monthly === 25 && k.regularFrom.trafficGB === 150 && q.regularFrom?.monthly === 22 && q.regularFrom.trafficGB === 100;
  if (!ok) faqs[4][1] = '比较时同时看月付价格、每月流量、是否属于入门小包、长周期折扣和设备限制，具体数值请看本页“最低价格起点”卡片。实际价格以品牌结算页为准。';
}
const faqHtml = `<div class="faq">${faqs.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join('')}</div>`;
const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };

// ================= 首页 =================
function home() {
  const title = 'JK机场推荐｜2026—2027机场推荐速览：最低价格、节点测速与网络状态';
  const description = 'JK机场专注2026—2027机场推荐，提供机场推荐品牌参考、最低套餐起价、节点测速截图、响应率及网络状态记录，帮助读者了解机场价格与线路表现。';
  const body = `
<section class="hero">
<span class="eyebrow">JK机场 · 机场推荐速览</span>
<h1>JK机场推荐：2026—2027年度机场选择与节点测速参考</h1>
<p class="sub">机场推荐不必花费大量时间比较。JK机场整理2026—2027机场推荐资讯、入门套餐价格、节点延迟截图与网络状态记录，让读者快速了解不同机场的价格和网络表现。</p>
<p class="lead">通过JK机场推荐速览，了解机场套餐价格、节点测速、响应率及网络状态。我们将重要机场推荐资料整理在一个页面，方便读者快速查看。</p>
<div class="btns"><a class="btn" href="/airport-recommend/">查看机场推荐</a><a class="btn ghost" href="/speed-test/">查看测速记录</a></div>
<div class="facts">
<div class="fact"><b class="c-orange">${yuan(lowestMonthly)} 起</b><span>入门小包最低月付（${lowest.map(b => esc(D(b.name))).join('、')}）</span></div>
<div class="fact"><b class="c-blue">${tests.latency.length} 个时段</b><span>节点延迟测速截图</span></div>
<div class="fact"><b class="c-green">${RANKED} 个品牌</b><span>2026—2027机场推荐排名</span></div>
<div class="fact"><b>${UPDATED}</b><span>资料更新日期</span></div>
</div>
</section>

<section class="sec" aria-labelledby="lowest">
${secHead('02', 'lowest', `机场推荐最低价格：月付 ${yuan(lowestMonthly)} 起`, `先看推荐排名${TOPN}的月付起价和价格优势，再看${lowest.map(b => esc(D(b.name))).join('与')}的 ${yuan(lowestMonthly)} 入门小包。价格优势全部按资料库价格计算：每 GB 单价 = 月付 ÷ 每月流量，长周期折合月价 = 周期总价 ÷ 月数。推荐排名内品牌的常规月付最低为${esc(D(recMinBrand))} ${yuan(recMin)}${promoText ? `；${esc(promoText)}` : ''}。`)}
<h3 class="sub-h">推荐排名${TOPN}：月付起价与价格优势</h3>
<div class="grid g3">${topPriceCards()}</div>
<h3 class="sub-h">低价入门参考：${yuan(lowestMonthly)} 入门小包（不在推荐排名内）</h3>
<p class="sec-intro">${lowest.map(b => esc(D(b.name))).join('与')}的入门小包流量较少，适合先试用一个月；常规套餐价格在卡片下方单独列出。</p>
<div class="grid g2">${lowestCards()}</div>
<p class="note">以上为资料库记录的入门小包价格，价格资料核对日期为 ${esc([...new Set(lowest.map(b => b.checkedDate))].join('、'))}，更新日期为 ${esc([...new Set(lowest.map(b => b.updatedDate))].join('、'))}。入门小包价格不代表常规套餐价格；实际价格以品牌结算页为准。</p>
</section>

<section class="sec" aria-labelledby="recommend">
${secHead('03', 'recommend', `2026—2027机场推荐排名：${RANKED} 个品牌`, `第 1–${homeCards.length} 名用卡片展示线路、节点地区、设备限制和测试资料入口（价格见上方价格卡片，不重复列出），第 ${homeCards.length + 1}–${RANKED} 名见下方简表。${RANKED} 个品牌中 ${brandsWithTest.length} 个有节点测试截图。${RANK_NOTE}`)}
<div class="grid g4">${brandCards(homeCards)}</div>
${homeRest.length ? `<h3 class="sub-h">机场推荐第 ${homeCards.length + 1}–${RANKED} 名</h3>${restTable(homeRest)}` : ''}
<p class="more"><a href="/airport-recommend/">查看全部 ${RANKED} 个品牌的套餐价格表与长周期价格 →</a></p>
</section>

<section class="sec" aria-labelledby="shots">
${secHead('04', 'shots', '机场推荐测速截图：6 个时段的节点延迟', '截图来自站长提供的原始记录，按测试时段从凌晨到晚间排列。不同品牌的测试日期、时段和网络环境不同，数据不能直接做速度排名。点击图片可查看完整截图。')}
<div class="grid g3">${shotCards()}</div>
${BW.map(t => { const im = img(t); return `<figure class="shot bw" style="margin-top:12px"><figcaption><strong>另一类测试：${esc(D(t.brand))} ${esc(t.type)}</strong>
<p style="margin:4px 0">这是带宽测试（下载 / 上传 / 延迟 / 抖动 / 丢包），与上方客户端节点延迟截图不是同一类测试，数值不能混在一起比较。北京时间 ${esc(t.slot)} · ${esc(t.date)} · 来源：${esc(t.source)}。</p>
<div class="kv">${t.rows.map(r => `<span>${esc(r.node)}：下载 <b>${r.down} Mbps</b> / 上传 <b>${r.up} Mbps</b></span>`).join('')}</div>
<a href="/speed-test/#${t.slug}">查看带宽测试截图与完整数据 →</a></figcaption></figure>`; }).join('')}
</section>

<section class="sec" aria-labelledby="status">
${secHead('05', 'status', '机场推荐网络状态：最近一次节点在线核验', '以下状态来自每个品牌最近一次测试记录，属于历史在线状态，不是实时监控。本站暂未接入实时监控 API，因此不显示实时在线数字。')}
${legend}
<div class="grid g4">${statusCards(brandsWithTest)}</div>
<p class="note"><i class="dot s-gray" style="display:inline-block;margin-right:6px"></i>灰色 · 无测试数据（${brandsNoTest.length} 个）：${brandsNoTest.map(n => esc(D(n))).join('、')}。节点测速明细见 <a href="/speed-test/#latency">测速与网络状态</a>。</p>
</section>

<section class="sec" aria-labelledby="guide">
${secHead('06', 'guide', '机场推荐应该先看哪些资料？', '')}
<ol class="steps">
<li><h3>机场套餐价格</h3><p>同时看月付价格和每月流量。${yuan(lowestMonthly)} 入门小包每月 ${starterGB.join('–')} GB，适合试用；推荐排名内品牌的常规套餐 ${yuan(regMin)}–${yuan(regMax)}/月起，流量更充足。限时开放的套餐价格不代表常规价格。</p></li>
<li><h3>机场节点及地区</h3><p>确认常用地区有节点，并且节点数量足够切换。本站收录的测试截图主要覆盖香港、台湾、日本、新加坡和美国五个地区。</p></li>
<li><h3>机场测速与响应率</h3><p>先看截图的日期和时段，再看响应率和平均延迟。晚高峰时段的数据更接近日常体验，单次响应率不代表长期在线率。</p></li>
<li><h3>付款周期与退款规则</h3><p>首次购买先选月付，确认可用后再考虑季付或年付折扣；退款通常需要联系客服申请，条件以品牌官方答复为准。</p></li>
</ol>
</section>

<section class="sec" aria-labelledby="faq">
${secHead('07', 'faq', '机场推荐常见问题', '')}
${faqHtml}
</section>`;
  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': U('/#website'), name: cfg.name, alternateName: ['JK机场推荐', 'jkjichang'], url: U('/'), inLanguage: 'zh-CN', description, publisher: { '@id': U('/#org') } },
    { '@context': 'https://schema.org', ...ORG },
    faqLd,
  ];
  return { path: '/', title, description, body, jsonld };
}

// ================= 机场推荐页 =================
function recommend() {
  const title = '2026—2027机场推荐排名：机场推荐价格、套餐流量与性价比参考｜JK机场';
  const description = `2026机场推荐与2027机场推荐排名：${cfg.recommendBrands.slice(0, 5).map(D).join('、')}等 ${RANKED} 个机场品牌的月付价格、套餐流量与长周期价格，标注价格核对日期，方便比较性价比。`;
  const perGB = p => p ? `¥${(p.monthly / p.trafficGB).toFixed(2)}` : '—';
  const rows = cfg.recommendBrands.map(n => {
    const b = P[n], t = LAT[n];
    return `<tr><td class="num">${RANK(n)}</td><td><a href="#${M(n).slug}">${esc(D(n))}</a></td><td class="num">${yuan(b?.entry?.monthly)}</td><td class="num">${gb(b?.entry?.trafficGB)}</td><td class="num">${perGB(b?.regularFrom)}</td><td class="num">${b?.promo ? `${yuan(b.promo.monthly)} / ${gb(b.promo.trafficGB)}` : '—'}</td><td>${t ? `<a href="/speed-test/#${M(n).slug}">${esc(t.slot)}</a>` : '暂无'}</td><td>${esc(b?.checkedDate || '待确认')}</td></tr>`;
  }).join('');
  const blocks = cfg.recommendBrands.map(n => {
    const b = P[n], t = LAT[n];
    if (!b || b.missing) return `<section class="article brand-block" id="${M(n).slug}"><h2>${esc(D(n))}</h2><p>资料待确认。</p></section>`;
    const cyc = ['季付', '半年付', '年付'];
    const planRows = b.plans.map(p => `<tr><td>${esc(p.name)}${p.isStarterPack ? ' <span class="tag t-price">入门小包</span>' : ''}${p.isPromo ? ' <span class="tag t-price">限时开放</span>' : ''}</td><td class="num">${gb(p.trafficGB)}</td><td class="num">${yuan(p.monthly)}</td>${cyc.map(c => `<td class="num">${p.cycles[c] != null ? yuan(p.cycles[c]) : '—'}</td>`).join('')}</tr>`).join('');
    return `<section class="article brand-block" id="${M(n).slug}">
<h2>${rankTag(n)} ${esc(D(n))}：月付 ${yuan(b.entry?.monthly)} 起（${gb(b.entry?.trafficGB)}/月）</h2>
<p>${b.lineType ? `线路：${esc(b.lineType)}。` : ''}${b.regions ? `节点地区：${esc(b.regions)}。` : ''}${b.devices ? `设备：${esc(b.devices)}。` : ''}</p>
<div class="tbl"><table><thead><tr><th>套餐</th><th class="num">每月流量</th><th class="num">月付</th><th class="num">季付</th><th class="num">半年付</th><th class="num">年付</th></tr></thead><tbody>${planRows}</tbody></table></div>
<ul class="points">
${b.yearlyPacks.map(y => `<li>年付小包「${esc(y.name)}」：${yuan(y.yearly)}/年，${gb(y.trafficGB)}/月</li>`).join('')}
${b.discount ? `<li>长周期折扣：${esc(b.discount)}</li>` : ''}
${b.refund ? `<li>退款：${esc(b.refund)}</li>` : ''}
${b.payment ? `<li>付款方式：${esc(b.payment)}</li>` : ''}
<li>测试资料：${t ? `<a href="/speed-test/#${M(n).slug}">北京时间 ${esc(t.slot)}，${t.ok}/${t.nodes} 个节点响应，平均延迟 ${t.avg} ms（${esc(t.date)}）</a>` : '暂无节点测试资料（待补资料），不显示测速评分'}</li>
</ul>
<p class="meta">${srcLine(b)}</p>
${aff(n)}
</section>`;
  }).join('');
  const slotRows = testsByTime.map(t => `<tr><td>${esc(t.slot)}</td><td>${esc(t.slotLabel)}</td><td><a href="#${t.slug}">${esc(D(t.brand))}</a></td><td class="num">${t.rate}</td><td class="num">${t.avg} ms</td></tr>`).join('');
  const body = `
<section class="hero">
<span class="eyebrow">2026机场推荐 · 2027机场推荐</span>
<h1>2026—2027机场推荐排名：${RANKED} 个机场品牌价格与套餐整理</h1>
<p class="sub">这一页按 JK机场推荐排名，把 ${RANKED} 个机场品牌放在同一张价格表里：月付起价、对应流量、每 GB 月付成本、限时价格和价格核对日期，适合想按预算挑选性价比机场的读者。</p>
<p class="rank-note">${RANK_NOTE}</p>
<p class="meta">价格来源：《机场资料库（34 家）》${esc(prices.databaseUpdated || '')} 版 · 价格核对日期 ${esc(checkedDates.join('、'))} · 实际价格以品牌结算页为准</p>
<nav class="toc" aria-label="品牌目录">${cfg.recommendBrands.map(n => `<a href="#${M(n).slug}">${RANK(n)}. ${esc(D(n))}</a>`).join('')}</nav>
</section>

<section class="sec" aria-labelledby="table">
${secHead('', 'table', '机场推荐排名价格速查表', `按推荐排名排列。月付起价取各品牌最便宜的常规月付套餐；节假日等限时开放的价格单独列出，不计入起价。“每 GB 月付”= 月付价格 ÷ 每月流量，只用于粗略比较性价比，不代表线路质量。`)}
<div class="tbl"><table><thead><tr><th class="num">排名</th><th>品牌</th><th class="num">月付起价</th><th class="num">对应流量</th><th class="num">每 GB 月付</th><th class="num">限时价格</th><th>测试时段</th><th>价格核对</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">推荐排名内品牌的月付起价在 ${yuan(regMin)}–${yuan(regMax)} 之间，最低为${esc(D(recMinBrand))}。想先低价试用，可看首页单独列出的${lowest.map(b => esc(D(b.name))).join('、')} ${yuan(lowestMonthly)} 入门小包（不在推荐排名内，流量较少）。实际价格以品牌结算页为准。</p>
</section>

<section class="sec" aria-labelledby="by-slot">
${secHead('', 'by-slot', '按使用时段参考机场推荐', '每个品牌只有一个时段的一次测试，下表只能说明“在这个时段测过、结果如何”，不能推断其他时段的表现。')}
<div class="tbl"><table><thead><tr><th>测试时段</th><th>时段属性</th><th>品牌</th><th class="num">响应率</th><th class="num">平均延迟</th></tr></thead><tbody>${slotRows}</tbody></table></div>
<p class="more"><a href="/speed-test/">查看全部测速截图与地区明细 →</a></p>
</section>

<section class="sec" aria-labelledby="brands">
${secHead('', 'brands', '各品牌套餐价格明细', '以下数据全部来自资料库，没有价格资料的字段显示“待确认”。')}
${blocks}
</section>`;
  const jsonld = [{
    '@context': 'https://schema.org', '@type': 'Article', headline: '2026—2027机场推荐排名：机场推荐价格、套餐流量与性价比参考', description, inLanguage: 'zh-CN',
    datePublished: cfg.published, dateModified: UPDATED, author: { '@type': 'Organization', name: cfg.name, url: U('/') }, publisher: ORG,
    mainEntityOfPage: U('/airport-recommend/'), image: U('/images/og-jkjichang.png'), keywords: '2026机场推荐,2027机场推荐,2026—2027机场推荐,机场推荐价格,性价比机场推荐',
  }];
  return { path: '/airport-recommend/', title, description, body, jsonld, crumbs: [['首页', '/'], ['机场推荐', '/airport-recommend/']], ogType: 'article' };
}

// ================= 机场官网响应状态（测速页） =================
// 静态 HTML 只输出白名单与“地址已核实 / 等待检测 / 地址待核实”（地址核实状态来自资料库总表），真实状态由前端读取 Worker 缓存后填入
const WS = cfg.websiteStatus;
const WS_TARGETS = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'targets.json'), 'utf8')).targets;
const WS_JS = fs.readFileSync(path.join(PUB, 'assets', 'website-status.js'), 'utf8');
// 站长手动运行 npm run monitor:update 得到的真实单次检测结果（没有则为 null）
const WS_SNAP_FILE = path.join(ROOT, 'data', 'website-status.json');
const WS_SNAP = fs.existsSync(WS_SNAP_FILE) ? JSON.parse(fs.readFileSync(WS_SNAP_FILE, 'utf8')) : null;
const bjTime = iso => new Date(Date.parse(iso) + 8 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
function websiteStatusSection() {
  const byBrand = Object.fromEntries(WS_TARGETS.map(t => [t.brand, t]));
  const snapById = Object.fromEntries((WS_SNAP?.results || []).filter(r => r.checkedAt).map(r => [r.id, r]));
  const cnt = { ok: 0, slow: 0, limited: 0, error: 0, nodata: 0 };
  let verifiedOnly = 0;
  const rows = cfg.recommendBrands.map(n => {
    const t = byBrand[n];
    const pending = !t?.monitorUrl;
    const verified = !!P[n]?.linkVerified;
    const label = verified ? '地址已核实' : pending ? '地址待核实' : '等待检测';
    const tip = verified ? '官网入口地址已核实（依据资料库核实记录）；尚无官网访问检测结果' : pending ? (t?.pendingReason || '缺少已核实的官网地址') : '尚未读取到检测结果';
    const id = t?.id || M(n).slug;
    const r = snapById[id];
    const state = r ? r.state : 'nodata';
    cnt[state]++;
    if (!r && verified) verifiedOnly++;
    const go = P[n]?.link
      ? `<a class="btn sm ws-go-btn" href="${esc(P[n].link)}" target="_blank" rel="sponsored nofollow noopener noreferrer" title="访问${esc(D(n))}官网（推广链接，新标签页打开）">访问官网 ↗</a>`
      : '<span class="tag t-gray">链接待确认</span>';
    return `<tr data-id="${esc(id)}" data-state="${state}"${verified ? ' data-verified="1"' : ''}>
<td class="ws-brand" data-label="机场品牌"><a href="/airport-recommend/#${M(n).slug}">${esc(D(n))}</a></td>
<td class="ws-status" data-label="官网响应状态"><span class="ws-st st-${r ? state : verified ? 'verified' : 'nodata'}" title="${esc(r ? r.detail || '' : tip)}"><i class="ws-dot"></i><span class="ws-lb">${esc(r ? r.label : label)}</span></span></td>
<td class="num ws-ms" data-label="响应时间">${typeof r?.ms === 'number' ? `${r.ms} ms` : '—'}</td>
<td class="num ws-code" data-label="HTTP 状态码">${typeof r?.code === 'number' ? r.code : '—'}</td>
<td class="ws-time" data-label="最近检测时间">${r ? bjTime(r.checkedAt) : '—'}</td>
<td class="ws-go" data-label="官网入口">${go}</td>
</tr>`;
  }).join('');
  const total = cfg.recommendBrands.length;
  const filters = [['all', '全部品牌', total], ['ok', '正常访问', cnt.ok], ['slow', '响应较慢', cnt.slow], ['limited', '访问受限', cnt.limited], ['error', '访问异常', cnt.error], ['nodata', '暂无数据', cnt.nodata]];
  const ready = WS_TARGETS.filter(t => t.monitorUrl).length;
  const snapAt = Object.keys(snapById).length ? WS_SNAP.generatedAt : null;
  const snapNote = snapAt ? `下表是北京时间 ${bjTime(snapAt)} 从${WS_SNAP.region}实际访问各官网得到的检测结果，约每 ${WS.autoUpdateHours} 小时自动更新一次，不是实时状态。` : '';
  return `<section class="sec ws" id="ws" aria-labelledby="status-table" data-api="${esc(WS.api)}" data-poll="${WS.pollSeconds}" data-stale="${WS.staleMinutes}"${snapAt ? ` data-snap="${esc(snapAt)}" data-snap-region="${esc(WS_SNAP.region)}" data-snap-hours="${WS.autoUpdateHours}"` : ''}>
<div class="ws-head">
<div class="ws-title">
<span class="ws-en">WEBSITE RESPONSE STATUS</span>
<h2 id="status-table">机场官网响应状态</h2>
<p class="sec-intro">定期检测各品牌官方网站的访问情况，记录官网响应状态、访问耗时及最近检测时间，帮助用户及时了解各机场官网当前的可访问情况。</p>
</div>
<div class="ws-side">
<div class="ws-upd"><span>最近更新（北京时间 UTC+8）</span><b id="ws-updated">${snapAt ? bjTime(snapAt) : '读取中…'}</b></div>
<button type="button" class="btn sm ghost ws-refresh" id="ws-refresh"><i class="ws-spin" aria-hidden="true"></i><span>刷新状态</span></button>
<p class="ws-hint" id="ws-hint" aria-live="polite">${snapAt ? `约每 ${WS.autoUpdateHours} 小时自动检测` : '正在读取检测结果…'}</p>
</div>
</div>
<p class="ws-notice" id="ws-notice" role="status"${snapAt ? `>${snapNote}` : ' hidden>'}</p>
<div class="ws-stats">
<div class="ws-stat"><b id="ws-c-all">${total}</b><span>收录品牌</span></div>
<div class="ws-stat c-ok"><b id="ws-c-ok">${cnt.ok}</b><span>正常访问</span></div>
<div class="ws-stat c-slow"><b id="ws-c-slow">${cnt.slow}</b><span>响应较慢</span></div>
<div class="ws-stat c-error"><b id="ws-c-error">${cnt.error}</b><span>访问异常</span></div>
<div class="ws-stat c-other"><b id="ws-c-other">${cnt.limited + cnt.nodata}</b><span>受限及待检测</span></div>
</div>
<div class="ws-filter" role="group" aria-label="按官网响应状态筛选">${filters.map(([f, l, c]) => `<button type="button" data-f="${f}" aria-pressed="${f === 'all'}"><span class="ws-fd st-${f}"></span>${l} <i>${c}</i></button>`).join('')}</div>
<div class="ws-wrap"><table class="ws-table">
<thead><tr><th>机场品牌</th><th>官网响应状态</th><th class="num">响应时间</th><th class="num">HTTP 状态码</th><th>最近检测时间</th><th>官网入口<small>（推广链接）</small></th></tr></thead>
<tbody>${rows}<tr class="ws-empty" hidden><td colspan="6">没有符合该状态的品牌</td></tr></tbody>
</table></div>
<div class="legend ws-legend" aria-label="官网响应状态颜色说明">
<span><i class="ws-dot st-ok"></i>正常访问：HTTP 2xx，${WS.slowMs} ms 以内</span>
<span><i class="ws-dot st-slow"></i>响应较慢：HTTP 2xx，超过 ${WS.slowMs} ms</span>
<span><i class="ws-dot st-limited"></i>访问受限 / 需要验证 / 跳转待核实（含 401、403、429，不代表官网失效）</span>
<span><i class="ws-dot st-error"></i>连接超时 / 解析失败 / 证书异常 / 访问异常 / 服务器异常</span>
${verifiedOnly ? '<span><i class="ws-dot st-verified"></i>地址已核实：官网入口地址已核对，尚无访问检测结果</span>\n' : ''}<span><i class="ws-dot st-nodata"></i>等待检测 / 暂无数据 / 地址待核实 / 数据已过期</span>
</div>
<p class="note ws-note">官网响应状态由本站监测服务器定期检测，仅反映检测地点在对应时间访问官方网站的情况。不同地区、网络运营商及设备的实际访问结果可能存在差异。官网响应时间不代表机场节点延迟、线路速度或服务质量。<br>检测地点：<span id="ws-region">${snapAt ? esc(WS_SNAP.region) : '服务端检测'}</span> · 响应时间 = 从发出 HTTP 请求到收到最终响应头的耗时（不是本地 Ping、节点延迟或完整网页加载时间） · 检测地址为资料库已核实的官网或官网入口首页（${ready} / ${total} 个），已去掉推广参数；部分入口首页是品牌自己的线路检测页，响应时间指该入口页的耗时。</p>
${snapAt ? '' : '<noscript><p class="note">需要启用 JavaScript 才能读取官网检测结果。</p></noscript>'}
<script>${WS_JS}</script>
</section>`;
}

// ================= 测速与网络状态页 =================
function speed() {
  const title = '机场推荐测速：机场节点延迟、在线状态与网络状态记录｜JK机场';
  const description = `机场推荐测速记录：${testsByTime.map(t => D(t.brand)).join('、')} ${tests.latency.length} 个时段的机场节点延迟截图、响应率与超时节点，另附灵动云 Cloudflare 带宽测试；状态为最近一次测试记录，非实时监控。`;
  const details = testsByTime.map(t => {
    const im = img(t);
    const s = status(t.brand);
    return `<section class="article brand-block" id="${t.slug}">
<h2>${esc(D(t.brand))} 节点延迟：北京时间 ${esc(t.slot)}（${esc(t.slotLabel)}）</h2>
<p><span class="badge ${s.cls}" style="display:inline-block"><i class="dot"></i>${s.label}</span></p>
<div class="kv"><span>测试日期 <b>${esc(t.date)}</b></span><span>节点 <b>${t.nodes}</b></span><span>响应 <b>${t.ok}</b></span><span>超时 <b>${t.timeout}</b></span><span>响应率 <b>${t.rate}</b></span><span>平均 <b>${t.avg} ms</b></span><span>最低 <b>${t.min} ms</b></span><span>最高 <b>${t.max} ms</b></span></div>
<p class="meta">${esc(t.dateNote)} · 测试地点：中国（未注明省市与运营商） · 数据来源：${esc(t.source)} · 测试内容：客户端显示的节点延迟，不含带宽与下载速度</p>
<div class="tbl"><table><thead><tr><th>地区</th><th class="num">节点数</th><th class="num">响应数</th><th class="num">超时数</th><th class="num">平均延迟</th><th class="num">最低</th><th class="num">最高</th></tr></thead><tbody>
${t.regions.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td><td class="num">${r[3]}</td><td class="num">${r[4] === '—' ? '—' : r[4] + ' ms'}</td><td class="num">${r[5] === '—' ? '—' : r[5] + ' ms'}</td><td class="num">${r[6] === '—' ? '—' : r[6] + ' ms'}</td></tr>`).join('')}
</tbody></table></div>
<ul class="points">${t.points.map(x => `<li>${esc(x)}</li>`).join('')}${t.sampleNote ? `<li>${esc(t.sampleNote)}</li>` : ''}</ul>
${im ? `<figure class="full-shot"><a href="${im.src}">${im.tag}</a><figcaption>图：${esc(D(t.brand))} 机场推荐测速截图 · 北京时间 ${esc(t.slot)} · 测试日期 ${esc(t.date)} · 来源：${esc(t.source)}${t.image.watermark ? ` · 图中水印 ${esc(t.image.watermark)} 为原始数据整理方` : ''}</figcaption></figure>` : '<p class="textonly">暂无原图，仅展示文字数据。</p>'}
<p style="margin-top:12px">${aff(t.brand)} <a class="btn sm ghost" href="/airport-recommend/#${M(t.brand).slug}">查看${esc(D(t.brand))}套餐价格</a></p>
</section>`;
  }).join('');
  const bw = BW.map(t => {
    const im = img(t);
    return `<section class="article brand-block bw" id="${t.slug}">
<h2>${esc(D(t.brand))} 带宽测试：Cloudflare Speed Test 四节点</h2>
<p>这张图属于<strong>带宽测试</strong>，测的是下载速度、上传速度、延迟、抖动和丢包，与上方客户端<strong>节点延迟测试</strong>是不同的测试类型，两者的“延迟”数值来源不同，不能直接对比。</p>
<p class="meta">测试时间：北京时间 ${esc(t.slot)} · ${esc(t.date)} · 连接协议：${esc(t.protocol)} · 来源：${esc(t.source)} · 下载与上传为图中标注的 90th percentile 数值</p>
<div class="tbl"><table><thead><tr><th>节点</th><th>测速服务器</th><th>测试时间</th><th class="num">下载</th><th class="num">上传</th><th class="num">延迟</th><th class="num">抖动</th><th class="num">丢包</th></tr></thead><tbody>
${t.rows.map(r => `<tr><td>${esc(r.node)}</td><td>${esc(r.server)}</td><td>${esc(r.time)}</td><td class="num">${r.down} Mbps</td><td class="num">${r.up} Mbps</td><td class="num">${r.latency} ms</td><td class="num">${r.jitter} ms</td><td class="num">${esc(r.loss)}</td></tr>`).join('')}
</tbody></table></div>
${im ? `<figure class="full-shot"><a href="${im.src}">${im.tag}</a><figcaption>图：${esc(D(t.brand))} Cloudflare Speed Test 带宽测试截图 · 北京时间 ${esc(t.slot)} · ${esc(t.date)} · 来源：${esc(t.source)}</figcaption></figure>` : ''}
</section>`;
  }).join('');
  const body = `
<section class="hero">
<span class="eyebrow">机场推荐测速 · 网络状态</span>
<h1>机场推荐测速与网络状态：${tests.latency.length} 个时段的节点延迟记录</h1>
<p class="sub">这里集中存放 JK机场收录的机场节点延迟截图、每个地区的延迟明细和超时节点，以及一张单独的带宽测试截图。节点状态都是“最近一次测试记录”，不是实时在线监控；本页另有各品牌官网的访问检测结果，与节点测速分开统计。</p>
<nav class="toc" aria-label="测速目录">${testsByTime.map(t => `<a href="#${t.slug}">${esc(D(t.brand))} ${esc(t.slot)}</a>`).join('')}${BW.map(t => `<a href="#${t.slug}">${esc(D(t.brand))} 带宽测试</a>`).join('')}</nav>
</section>

<section class="sec" aria-labelledby="metrics">
${secHead('', 'metrics', '先分清这些测速指标', '')}
<div class="tbl"><table><thead><tr><th>指标</th><th>含义</th><th>本站数据来源</th></tr></thead><tbody>
<tr><td>节点延迟</td><td>客户端测到的节点响应时间（ms），越低响应越快，不等于下载速度</td><td>6 张节点延迟截图</td></tr>
<tr><td>节点响应率</td><td>本次测试中返回延迟的节点 ÷ 节点总数，只代表那一次测试</td><td>6 张节点延迟截图</td></tr>
<tr><td>下载速度 / 上传速度</td><td>单位 Mbps，需要带宽测速工具测量</td><td>灵动云 Cloudflare 带宽测试</td></tr>
<tr><td>抖动</td><td>多次延迟之间的波动（ms），影响语音、视频通话</td><td>灵动云 Cloudflare 带宽测试</td></tr>
<tr><td>丢包</td><td>数据包丢失比例，影响连接稳定</td><td>灵动云 Cloudflare 带宽测试</td></tr>
</tbody></table></div>
</section>

${websiteStatusSection()}

<section class="sec" aria-labelledby="latency">
${secHead('', 'latency', '机场节点延迟截图与地区明细', '按测试时段从凌晨到晚间排列。每张截图都标注品牌、测试时间、日期和数据来源。')}
${details}
</section>

<section class="sec" aria-labelledby="bandwidth">
${secHead('', 'bandwidth', '机场带宽测试（与节点延迟分开展示）', '')}
${bw}
</section>

<section class="sec" aria-labelledby="limits">
${secHead('', 'limits', '机场推荐测速数据的使用限制', '')}
<ol class="steps">
<li><h3>不把延迟当作下载速度</h3><p>节点延迟截图只记录响应时间，没有测带宽；下载与上传只看带宽测试数据。</p></li>
<li><h3>不把一次响应率当作长期在线率</h3><p>响应率只代表截图那一次测试，长期稳定需要多日、多时段持续记录。</p></li>
<li><h3>不同日期与环境不做速度排名</h3><p>6 张截图的测试日期、时段和网络环境不同，本站只并列展示，不按延迟高低排名。</p></li>
<li><h3>测试方法未经本站独立核实</h3><p>截图来自站长提供的原始记录，测试地点只标注“中国”，未注明省市与运营商。</p></li>
</ol>
</section>`;
  const imgs = [...testsByTime, ...BW].map(t => img(t)).filter(Boolean);
  const jsonld = [{
    '@context': 'https://schema.org', '@type': 'Article', headline: '机场推荐测速与网络状态：节点延迟记录', description, inLanguage: 'zh-CN',
    datePublished: cfg.published, dateModified: UPDATED, author: { '@type': 'Organization', name: cfg.name, url: U('/') }, publisher: ORG,
    mainEntityOfPage: U('/speed-test/'), image: imgs.map(i => ({ '@type': 'ImageObject', url: U(i.src), width: i.w, height: i.h, caption: i.alt })),
    keywords: '机场推荐测速,机场节点延迟,机场网络状态,机场在线状态',
  }];
  return { path: '/speed-test/', title, description, body, jsonld, crumbs: [['首页', '/'], ['测速与网络状态', '/speed-test/']], ogType: 'article', images: imgs };
}

// ================= 关于本站 =================
function about() {
  const title = '关于JK机场：机场推荐资料来源与测试说明｜JK机场';
  const description = 'JK机场推荐资料说明：推荐排名的含义、价格资料来源与核对日期、节点测速截图来源、网络状态的统计口径、推广链接披露，以及本站不做速度排名和实时监控的原因。';
  const body = `
<section class="hero">
<span class="eyebrow">关于本站</span>
<h1>关于JK机场：机场推荐资料与测试说明</h1>
<p class="sub">JK机场（jkjichang.blog）是一个只做机场推荐的轻量网站：一个首页速览、一张机场推荐价格表、一页测速与网络状态记录。这一页说明这些资料从哪里来、怎么更新、有哪些限制。</p>
</section>
<div class="article">
<h2 id="scope">JK机场做什么、不做什么</h2>
<ul>
<li>做：给出 ${RANKED} 个品牌的机场推荐排名，整理各品牌的月付起价、套餐价格、节点测速截图和最近一次网络状态。</li>
<li>不做：不建设大型品牌百科，不给品牌打星级评分，不按测速数据做速度排名，不把历史截图包装成实时在线数据。</li>
</ul>
<h2 id="ranking">推荐排名说明</h2>
<p>机场推荐排名为 JK机场站长编辑排序，第 1 名为${esc(D(cfg.recommendBrands[0]))}。排名不是测速成绩排名：${RANKED} 个品牌中只有 ${brandsWithTest.length} 个有节点测试截图，且测试日期、时段和网络环境各不相同，数据不能直接比较。${lowest.map(b => esc(D(b.name))).join('、')}作为 ${yuan(lowestMonthly)} 入门小包价格参考单独列在首页，不在推荐排名内。</p>
<h2 id="price-source">价格资料来源</h2>
<p>价格来自站长整理的《机场资料库（34 家）》${esc(prices.databaseUpdated || '')} 版。本站构建时直接从资料库解析价格，页面不手工录入价格；资料库更新后重新生成页面即可同步。每张价格卡片都标注价格核对日期和资料更新日期，目前推荐品牌的价格核对日期为 ${esc(checkedDates.join('、'))}。品牌随时可能调价，实际价格以品牌结算页为准。</p>
<h2 id="test-source">测速资料来源</h2>
<p>节点延迟截图与 Cloudflare 带宽测试截图来自站长提供的原始记录，测试地点只标注为“中国”（未注明省市与运营商），测试方法与环境未经本站独立核实。灵动云节点延迟截图保留原图日期 2026-11-29，其余 5 张截图在资料库中记录为 2026-11-30 至 2026-12-02 之间测试。飞猫云截图带有原始数据整理方 jichangjiedian.blog 的水印，本站按原图展示，未作修改。</p>
<h2 id="status-rule">网络状态的统计口径</h2>
<ul>
<li>绿色：本次测试节点全部有响应；橙色：部分节点超时；红色：本次测试没有响应；灰色：没有测试数据。</li>
<li>平均延迟只统计有读数的节点，不含超时节点，也不含自动选择、故障转移和 DIRECT 等辅助策略。</li>
<li>本站暂未接入实时监控 API，所有状态都称为“最近一次测试记录”或“历史在线状态”。如果将来接入实时监控，会同时显示最近更新时间。</li>
</ul>
<h2 id="update">更新方式</h2>
<p>价格随资料库更新；测速截图在收到新的原始截图并核对后更新，没有固定周期。没有资料的字段显示“待确认”或“待补资料”，不会用估算值填充。</p>
<h2 id="disclosure">推广链接披露</h2>
<p>本站部分机场推荐页面包含推广链接。通过相关链接注册或购买，本站可能获得推广佣金，但不会因此增加用户购买价格。推广链接均标注“推广链接”。测试图片与部分品牌资料来自站长提供的原始记录及资料整理，不代表持续性能保证，也不构成品牌官方认证。</p>
<h2 id="log">更新记录</h2>
<ul><li>${UPDATED}：JK机场上线，发布 ${RANKED} 个品牌的机场推荐排名、${tests.latency.length} 张节点延迟截图与 ${BW.length} 张带宽测试截图。</li></ul>
</div>`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: '关于JK机场', description, url: U('/about/'), inLanguage: 'zh-CN', dateModified: UPDATED, publisher: ORG, isPartOf: { '@id': U('/#website') } }];
  return { path: '/about/', title, description, body, jsonld, crumbs: [['首页', '/'], ['关于本站', '/about/']] };
}

function notFound() {
  return { path: '/404.html', title: '页面不存在｜JK机场', description: '页面不存在，请返回JK机场首页查看机场推荐。', noindex: true, body: `<section class="hero"><h1>页面不存在</h1><p class="sub">这个地址没有内容。可以从下面的链接继续查看机场推荐资料。</p><div class="btns"><a class="btn" href="/">返回首页</a><a class="btn ghost" href="/airport-recommend/">机场推荐</a><a class="btn ghost" href="/speed-test/">测速与网络状态</a></div></section>` };
}

// ================= 输出 =================
fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(PUB, DIST, { recursive: true });
fs.rmSync(path.join(DIST, 'assets', 'site.css')); // CSS 已内联
fs.rmSync(path.join(DIST, 'assets', 'website-status.js')); // JS 已内联到测速页
try { fs.rmdirSync(path.join(DIST, 'assets')); } catch {}

const pages = [home(), recommend(), speed(), about()];
for (const pg of [...pages, notFound()]) {
  const out = pg.path.endsWith('.html') ? path.join(DIST, pg.path) : path.join(DIST, pg.path, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, layout(pg));
}

fs.writeFileSync(path.join(DIST, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#245BDB"/><text x="32" y="43" font-family="Arial,sans-serif" font-size="28" font-weight="700" fill="#fff" text-anchor="middle">JK</text></svg>`);
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /404.html\n\nSitemap: ${U('/sitemap.xml')}\n`);
const smImgs = { '/speed-test/': pages[2].images };
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map(pg => `<url><loc>${U(pg.path)}</loc><lastmod>${UPDATED}</lastmod>${(smImgs[pg.path] || []).map(i => `<image:image><image:loc>${U(i.src)}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(DIST, `${cfg.indexNowKey}.txt`), cfg.indexNowKey);
// Cloudflare Pages：_redirects / _headers
fs.writeFileSync(path.join(DIST, '_redirects'), `# 301 规范：旧式/无斜杠地址 → 规范地址（http→https、www→裸域请在 Cloudflare 后台设置）
/index.html / 301
/airport-recommend /airport-recommend/ 301
/airport-recommend/index.html /airport-recommend/ 301
/speed-test /speed-test/ 301
/speed-test/index.html /speed-test/ 301
/about /about/ 301
/about/index.html /about/ 301
`);
fs.writeFileSync(path.join(DIST, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Strict-Transport-Security: max-age=31536000; includeSubDomains
/images/*
  Cache-Control: public, max-age=2592000
/favicon*
  Cache-Control: public, max-age=2592000
/*.html
  Cache-Control: public, max-age=0, must-revalidate
`);
console.log(`dist：${pages.length} 个页面 + 404 · sitemap ${pages.length} 个 URL · 推荐排名 ${RANKED} 家 · 入门小包最低月付 ${yuan(lowestMonthly)}`);
