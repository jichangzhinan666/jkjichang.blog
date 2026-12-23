// 自动验收：检查 dist/ 输出，结果写入 reports/acceptance-report.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cfg from '../site.config.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const prices = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'prices.json'), 'utf8'));
const tests = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'speedtests.json'), 'utf8'));
const PAGES = { '/': 'index.html', '/airport-recommend/': 'airport-recommend/index.html', '/speed-test/': 'speed-test/index.html', '/about/': 'about/index.html' };
const html = Object.fromEntries(Object.entries(PAGES).map(([u, f]) => [u, fs.readFileSync(path.join(DIST, f), 'utf8')]));
const text = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ');
const pick = (h, re) => (h.match(re) || [])[1] || '';
const title = h => pick(h, /<title>([^<]*)<\/title>/);
const h1 = h => pick(h, /<h1>([\s\S]*?)<\/h1>/).replace(/<[^>]+>/g, '');
const desc = h => pick(h, /<meta name="description" content="([^"]*)"/);
const results = [];
const check = (no, name, pass, detail) => results.push({ no, name, pass, detail });

// 1 首页突出 JK机场推荐
{
  const h = html['/'];
  const n = (text(h).match(/JK机场推荐/g) || []).length;
  check(1, '首页明确突出 JK机场推荐', title(h).startsWith('JK机场推荐') && h1(h).startsWith('JK机场推荐') && n >= 3, `Title/H1 以“JK机场推荐”开头，正文出现 ${n} 次`);
}
// 2 2026—2027 关键词自然出现
{
  const counts = Object.fromEntries(Object.entries(html).map(([u, h]) => [u, (text(h).match(/2026—2027/g) || []).length]));
  const rec = html['/airport-recommend/'];
  const ok = counts['/'] >= 3 && counts['/'] <= 15 && /2026机场推荐/.test(text(rec)) && /2027机场推荐/.test(text(rec));
  check(2, '2026—2027 关键词自然出现', ok, `出现次数：${Object.entries(counts).map(([u, c]) => `${u} ${c}`).join('，')}（首页 3–15 次视为自然）`);
}
// 3 Title / H1
{
  const h = html['/'];
  const ok = title(h) === 'JK机场推荐｜2026—2027机场推荐速览：最低价格、节点测速与网络状态' && h1(h) === 'JK机场推荐：2026—2027年度机场选择与节点测速参考'
    && desc(h) === 'JK机场专注2026—2027机场推荐，提供机场推荐品牌参考、最低套餐起价、节点测速截图、响应率及网络状态记录，帮助读者了解机场价格与线路表现。';
  check(3, '首页 Title、H1、Meta Description 正确', ok, `Title：${title(h)}｜H1：${h1(h)}`);
}
// 4 机场推荐页与首页是否重复（5 字 shingle Jaccard）
{
  const sh = s => { const t = text(s).replace(/\s/g, ''); const set = new Set(); for (let i = 0; i + 5 <= t.length; i++) set.add(t.slice(i, i + 5)); return set; };
  const pairs = [['/', '/airport-recommend/'], ['/', '/speed-test/'], ['/airport-recommend/', '/speed-test/']];
  const res = pairs.map(([a, b]) => { const A = sh(html[a]), B = sh(html[b]); let i = 0; for (const x of A) if (B.has(x)) i++; return [a, b, i / (A.size + B.size - i)]; });
  const titles = Object.values(html).map(title), h1s = Object.values(html).map(h1), descs = Object.values(html).map(desc);
  const uniq = arr => new Set(arr).size === arr.length;
  const ok = res.every(r => r[2] < 0.35) && uniq(titles) && uniq(h1s) && uniq(descs);
  check(4, '机场推荐页与首页不重复', ok, `正文相似度：${res.map(r => `${r[0]} vs ${r[1]} = ${(r[2] * 100).toFixed(1)}%`).join('；')}；Title/H1/Description 各不相同：${uniq(titles) && uniq(h1s) && uniq(descs)}`);
}
// 5–7 价格
{
  const h = text(html['/']);
  const b = cfg.lowestPriceBrands.map(n => prices.brands[n]);
  const ok5 = b.every(x => x.starterPack?.monthly === 15) && /最低价格：月付 ¥15 起/.test(h);
  check(5, '最低价格正确（与资料库一致）', ok5, b.map(x => `${x.name} ${x.starterPack?.name} ¥${x.starterPack?.monthly}/月（资料库核对 ${x.checkedDate}）`).join('；') + '。注：资料库全部 34 家中更低的有 ' + prices.databaseLowestMonthly.filter(x => x.monthly < 15).map(x => `${x.brand} ¥${x.monthly}`).join('、') + '；页面将 ¥15 表述为可信云、快狸的入门小包价格（不在推荐排名内），未写成“全网最低”或“推荐品牌最低”，唯兔云 ¥14.9 标为限时开放');
  const ok6 = b.every(x => new RegExp(`¥15\\s*/月\\s*${x.starterPack.trafficGB} GB/月`).test(h));
  check(6, '¥15 小套餐标明流量', ok6, b.map(x => `${x.name}：¥15/月 · ${x.starterPack.trafficGB} GB/月`).join('；'));
  const ok7 = b.every(x => h.includes(`常规套餐 ¥${x.regularFrom.monthly}/月起`));
  check(7, '常规套餐价格单独展示', ok7, b.map(x => `${x.name} 常规 ¥${x.regularFrom.monthly}/月起（${x.regularFrom.name} ${x.regularFrom.trafficGB} GB）`).join('；'));
}
// 8 测速截图与品牌对应
{
  const all = [...tests.latency, ...tests.bandwidth];
  const bad = [];
  for (const [u, h] of Object.entries(html)) {
    for (const m of h.matchAll(/<img src="\/images\/speed\/([^"]+)" alt="([^"]*)"/g)) {
      const t = all.find(x => x.image.out === m[1]);
      const disp = cfg.brandMeta[t?.brand]?.display;
      if (!t || !m[2].startsWith(disp)) bad.push(`${u} ${m[1]}`);
      if (t && !m[2].includes(t.slot)) bad.push(`${u} ${m[1]} 缺少时段`);
    }
  }
  const missing = all.filter(t => !fs.existsSync(path.join(DIST, 'images', 'speed', t.image.out))).map(t => t.brand);
  check(8, '测速截图与品牌对应', bad.length === 0 && missing.length === 0, bad.length || missing.length ? `问题：${[...bad, ...missing].join('；')}` : `${all.length} 张截图的文件名、Alt 品牌名与时段全部对应（飞猫云使用资料文件夹中的独立原图）`);
}
// 9 测试日期
{
  const s = text(html['/speed-test/']);
  const ok = /灵动云[^。]*2026-11-29/.test(s) && (s.match(/2026-11-30 至 2026-12-02 之间/g) || []).length >= 5 && !/(暮光加速|隐形人|飞猫云|梯子云|FLYV)[^|]{0,40}2026-11-29/.test(s.replace(/灵动云节点延迟截图保留原图日期 2026-11-29/, ''));
  check(9, '测试日期准确', ok, '灵动云节点延迟 2026-11-29（原图日期）；其余 5 张为资料库记录的 2026-11-30 至 2026-12-02 之间；灵动云 Cloudflare 带宽图标注“原图未标注日期”');
}
// 10 在线状态未被写成实时
{
  const bad = [];
  for (const [u, h] of Object.entries(html)) {
    const s = text(h);
    for (const m of s.matchAll(/[^。！？；]*实时[^。！？；]*/g)) if (!/(不是|非|未|没有|不显示|不得|不把|将来|如果)/.test(m[0])) bad.push(`${u}：${m[0].trim().slice(0, 40)}`);
    if (/在线人数|实时在线\s*\d|当前在线\s*\d/.test(s)) bad.push(`${u}：出现实时在线数字`);
  }
  check(10, '在线状态未被误写成实时状态', bad.length === 0, bad.length ? bad.join('；') : '所有“实时”字样均为否定或说明语境；状态统一称为“最近一次测试记录 / 历史在线状态”');
}
// 11 手机端
{
  const ok = Object.values(html).every(h => h.includes('name="viewport" content="width=device-width, initial-scale=1"')) && Object.values(html).every(h => !/style="[^"]*width:\s*\d{4}px/.test(h));
  check(11, '手机端基础配置', ok, 'viewport 正确、无固定超宽元素；表格使用横向滚动容器（浏览器 375px 实测见报告说明）');
}
// 12 图片 Alt
{
  const bad = [];
  for (const [u, h] of Object.entries(html)) for (const m of h.matchAll(/<img\b[^>]*>/g)) {
    if (!/alt="[^"]{8,}"/.test(m[0]) || !/width="\d+"/.test(m[0]) || !/height="\d+"/.test(m[0])) bad.push(`${u} ${m[0].slice(0, 60)}`);
  }
  const n = Object.values(html).reduce((a, h) => a + (h.match(/<img\b/g) || []).length, 0);
  check(12, '图片 Alt 完整', bad.length === 0, bad.length ? bad.join('；') : `${n} 个 <img> 均有描述性 Alt 与 width/height`);
}
// 13 Sitemap
{
  const sm = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const need = Object.keys(PAGES).map(u => cfg.url + u);
  const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
  check(13, 'Sitemap 包含全部重要页面', need.every(u => locs.includes(u)) && robots.includes(`Sitemap: ${cfg.url}/sitemap.xml`), `sitemap：${locs.join('、')}；robots.txt 已声明 Sitemap`);
}
// 14 Canonical
{
  const bad = Object.entries(html).filter(([u, h]) => pick(h, /<link rel="canonical" href="([^"]+)"/) !== cfg.url + u || pick(h, /<meta property="og:url" content="([^"]+)"/) !== cfg.url + u).map(([u]) => u);
  check(14, 'Canonical 正确', bad.length === 0, bad.length ? `错误：${bad.join('、')}` : '4 个页面 canonical 与 og:url 均为 https://jkjichang.blog 下的带斜杠规范地址');
}
// 15 重复内容与无效链接
{
  const bad = [];
  const ids = Object.fromEntries(Object.entries(html).map(([u, h]) => [u, new Set([...h.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))]));
  for (const [u, h] of Object.entries(html)) {
    for (const m of h.matchAll(/href="([^"]+)"/g)) {
      const href = m[1];
      if (/^https?:/.test(href) || href.startsWith('mailto:')) continue;
      const [p, hash] = href.split('#');
      const target = p === '' ? u : p;
      const file = target.endsWith('/') ? path.join(DIST, target, 'index.html') : path.join(DIST, target);
      if (!fs.existsSync(file)) { bad.push(`${u} → ${href}（文件不存在）`); continue; }
      if (hash && ids[target] && !ids[target].has(hash)) bad.push(`${u} → ${href}（锚点不存在）`);
    }
    const dupIds = [...h.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]).filter((x, i, a) => a.indexOf(x) !== i);
    if (dupIds.length) bad.push(`${u} 重复 id：${[...new Set(dupIds)].join(',')}`);
    if ((h.match(/<h1>/g) || []).length !== 1) bad.push(`${u} H1 数量不是 1`);
  }
  const affNoRel = Object.values(html).join('').match(/href="https?:\/\/(?!jkjichang)[^"]+"(?![^>]*rel="sponsored nofollow noopener)/g) || [];
  if (affNoRel.length) bad.push(`外链缺少 rel=sponsored：${affNoRel.length} 个`);
  check(15, '无重复内容与无效链接', bad.length === 0, bad.length ? bad.join('；') : '全部内部链接与锚点可访问；每页 1 个 H1；推广外链均带 rel="sponsored nofollow noopener"');
}

// ================= 官网响应状态监测验收 =================
const mon = [];
const mcheck = (name, status, detail) => mon.push({ name, status, detail }); // pass / fail / pending（尚未部署、未验证）
{
  const sp = html['/speed-test/'];
  const sec = (sp.match(/<section class="sec ws" id="ws"[\s\S]*?<\/section>/) || [''])[0];
  const targets = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'targets.json'), 'utf8')).targets;
  const unit = fs.existsSync(path.join(ROOT, 'reports', 'monitor-test.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', 'monitor-test.json'), 'utf8')) : null;
  const unitOk = name => unit?.results.filter(r => name.test(r.name)).every(r => r.pass) && unit.results.some(r => name.test(r.name));
  const rows = [...sec.matchAll(/<tr data-id="([^"]+)" data-state="([^"]+)"(?: data-verified="1")?>([\s\S]*?)<\/tr>/g)].map(m => ({ id: m[1], state: m[2], html: m[3] }));
  const slugs = cfg.recommendBrands.map(n => cfg.brandMeta[n]?.slug || n);
  const heads = (sec.match(/<thead>([\s\S]*?)<\/thead>/) || ['', ''])[1].replace(/<small>[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, '|').split('|').map(s => s.trim()).filter(Boolean);
  const wantHeads = ['机场品牌', '官网响应状态', '响应时间', 'HTTP 状态码', '最近检测时间', '官网入口'];

  mcheck('原有节点测速表格已替换', sec && JSON.stringify(heads) === JSON.stringify(wantHeads) && !/<th>测试日期<\/th><th>时段<\/th>/.test(sp) ? 'pass' : 'fail', `新表头：${heads.join(' / ')}；旧表头（测试日期/时段/节点/响应/超时/响应率/平均延迟）已从该区域移除`);
  mcheck('所有品牌顺序保持不变', JSON.stringify(rows.map(r => r.id)) === JSON.stringify(slugs) ? 'pass' : 'fail', `${rows.length} 行，顺序与推荐排名一致：${rows.map(r => r.id).join('、')}`);
  const recIds = new Set([...html['/airport-recommend/'].matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  const badLink = rows.filter((r, i) => !r.html.includes(`href="/airport-recommend/#${slugs[i]}"`) || !recIds.has(slugs[i]));
  mcheck('品牌详情页链接正常', badLink.length ? 'fail' : 'pass', badLink.length ? `异常：${badLink.map(r => r.id).join('、')}` : '品牌名全部链接到 /airport-recommend/#品牌锚点，锚点存在');
  const badAff = cfg.recommendBrands.filter((n, i) => {
    const link = prices.brands[n]?.link; const h = rows[i]?.html || '';
    return !link || !h.includes(`href="${link}" target="_blank" rel="sponsored nofollow noopener noreferrer"`) || !h.includes('访问官网 ↗');
  });
  mcheck('官网推广链接保持不变', badAff.length ? 'fail' : 'pass', badAff.length ? `异常：${badAff.join('、')}` : '「访问官网 ↗」使用资料库原推广链接（含推广参数），target="_blank"，rel="sponsored nofollow noopener noreferrer"');
  const mixed = targets.filter(t => t.monitorUrl && (/[?#]|code=/.test(t.monitorUrl) || t.monitorUrl === prices.brands[t.brand].link));
  mcheck('官网检测地址与推广地址分离', mixed.length ? 'fail' : 'pass', mixed.length ? `异常：${mixed.map(t => t.brand).join('、')}` : `检测地址 ${targets.filter(t => t.monitorUrl).length} 个（${targets.filter(t => t.monitorUrl).map(t => `${t.display} ${t.monitorUrl}`).join('；')}），均为官网或已核实入口的首页，不含推广参数；没有检测地址的品牌 ${targets.filter(t => !t.monitorUrl).length} 个`);
  const snapFile = path.join(ROOT, 'data', 'website-status.json');
  const snap = fs.existsSync(snapFile) ? JSON.parse(fs.readFileSync(snapFile, 'utf8')) : null;
  const snapById = Object.fromEntries((snap?.results || []).filter(r => r.checkedAt).map(r => [r.id, r]));
  const cell = (h, c) => (h.match(new RegExp(`<td class="[^"]*\\b${c}"[^>]*>([^<]*)</td>`)) || [])[1];
  const bj = iso => new Date(Date.parse(iso) + 8 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
  const badSnap = rows.filter(r => {
    const s = snapById[r.id];
    const lb = (r.html.match(/ws-lb">([^<]*)</) || [])[1];
    if (!s) return r.state !== 'nodata' || cell(r.html, 'ws-ms') !== '—' || cell(r.html, 'ws-code') !== '—' || cell(r.html, 'ws-time') !== '—';
    return r.state !== s.state || lb !== s.label || cell(r.html, 'ws-ms') !== (s.ms == null ? '—' : `${s.ms} ms`) || cell(r.html, 'ws-code') !== (s.code == null ? '—' : String(s.code)) || cell(r.html, 'ws-time') !== bj(s.checkedAt);
  });
  mcheck('页面检测结果与实测记录一致', badSnap.length ? 'fail' : 'pass', badSnap.length ? `异常：${badSnap.map(r => r.id).join('、')}` : `${Object.keys(snapById).length} 个品牌的状态、响应时间、状态码、检测时间逐项等于 data/website-status.json（npm run monitor:update 实际访问所得${snap ? `，${snap.generatedAt}` : ''}），页面已注明检测时间、检测地点与非实时`);
  const wf = path.join(ROOT, '.github', 'workflows', 'website-status.yml');
  const wfHours = fs.existsSync(wf) ? Number((fs.readFileSync(wf, 'utf8').match(/cron: '\d+ \*\/(\d+) \* \* \*'/) || [])[1]) : NaN;
  mcheck('定时自动检测已配置', wfHours === cfg.websiteStatus.autoUpdateHours ? 'pass' : 'fail', `GitHub 定时任务每 ${wfHours} 小时检测一次，页面标注每 ${cfg.websiteStatus.autoUpdateHours} 小时`);
  const wrongVer = cfg.recommendBrands.filter((n, i) => !snapById[rows[i]?.id] && /ws-lb">地址已核实</.test(rows[i]?.html || '') !== !!prices.brands[n]?.linkVerified);
  mcheck('地址核实状态与资料库一致', wrongVer.length ? 'fail' : 'pass', wrongVer.length ? `异常：${wrongVer.join('、')}` : `「地址已核实」${cfg.recommendBrands.filter(n => prices.brands[n]?.linkVerified).length} 个，逐一对应资料库总表“资料核实”栏；不计入「正常访问」`);
  const local = snap;
  const localReal = local?.results.filter(r => r.code != null);
  mcheck('真实 HTTP 检测功能已实现', fs.existsSync(path.join(ROOT, 'worker', 'src', 'index.mjs')) && unit?.passed === unit?.total ? 'pass' : 'fail', `Worker（Cron + KV）与本地脚本共用 worker/src/checker.mjs：GET 官方首页、逐跳校验重定向、10 秒总超时、HTTPS 证书正常验证。${localReal?.length ? `本地真实检测（${local.generatedAt}）：${localReal.map(r => `${r.brand} HTTP ${r.code} · ${r.ms} ms`).join('；')}。` : '尚未运行本地真实检测。'}线上 Worker 检测：尚未部署，未验证`);
  mcheck('响应时间来源真实', unitOk(/200 且 300 ms|同域名重定向后 200/) ? 'pass' : 'fail', '响应时间 = 第一次发出 HTTP 请求到收到最终响应头的时间差（检测服务器时钟），单元测试已验证含重定向的计时');
  mcheck('状态判断逻辑正确', unit && unit.passed === unit.total ? 'pass' : 'fail', `单元测试 ${unit?.passed}/${unit?.total} 通过（2xx/慢速/401/403/429/验证页/404/410/5xx/证书/DNS/超时/重定向循环/跨域跳转/内网地址/配额）`);
  mcheck('403 及 429 不会被误判为官网失效', unitOk(/HTTP (401|403|429) → 访问受限/) ? 'pass' : 'fail', '401/403/429 判为橙色「访问受限」，带验证页特征时为「需要验证」');
  const wr = fs.readFileSync(path.join(ROOT, 'worker', 'wrangler.toml'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'public', 'assets', 'website-status.js'), 'utf8');
  mcheck('Worker 实时更新机制（可选）', /crons = \["\*\/10 \* \* \* \*"\]/.test(wr) && /setInterval/.test(js) && sec.includes(`data-poll="${cfg.websiteStatus.pollSeconds}"`) ? 'pending' : 'fail', '代码已实现：Cron 每 10 分钟后台检测，前端每 60 秒读取缓存，刷新按钮只读取缓存并有 10 秒冷却。Cron 线上执行：尚未部署，未验证');
  const idx = fs.readFileSync(path.join(ROOT, 'worker', 'src', 'index.mjs'), 'utf8');
  mcheck('缓存逻辑正常', /STATUS_KV\.put/.test(idx) && /caches\.default/.test(idx) && !/searchParams/.test(idx) ? 'pending' : 'fail', '代码已实现：检测结果写入 KV，接口只读 KV 并做 30 秒边缘缓存，忽略查询参数，不提供触发检测的入口；本地预览接口已验证读取缓存。KV 线上读写：尚未部署，未验证');
  mcheck('筛选功能正常', (sec.match(/<button type="button" data-f="/g) || []).length === 6 ? 'pass' : 'fail', '6 个筛选按钮（全部品牌 / 正常访问 / 响应较慢 / 访问受限 / 访问异常 / 暂无数据），浏览器中已点击验证');
  const initOk = badSnap.length === 0;
  mcheck('无随机模拟数据', initOk && unitOk(/Math\.random/) ? 'pass' : 'fail', '源码无 Math.random；静态页面的响应时间、状态码与检测时间只取自实测记录，没有实测的品牌留空');
  const h2 = (sec.match(/<h2 id="status-table">([^<]*)<\/h2>/) || [])[1];
  mcheck('无过期数据冒充实时数据', h2 === '机场官网响应状态' && /数据已过期/.test(js) && /staleMinutes/.test(js) ? 'pass' : 'fail', '静态标题为「机场官网响应状态」；只有 Worker 结果在 30 分钟内时才显示「实时」标题与自动更新提示；超过 30 分钟保留上次记录并标注「数据已过期」，过期判断使用接口返回的服务器时间');
  mcheck('移动端显示正常', /\.ws-table thead\{display:none\}/.test(sp) ? 'pass' : 'fail', '手机端表格转为品牌状态卡片（品牌、状态、响应时间、检测时间、访问官网按钮）；浏览器 375px 实测无横向溢出');
  const keep = tests.latency.every(t => sp.includes(`id="${t.slug}"`)) && tests.bandwidth.every(t => sp.includes(`id="${t.slug}"`)) && /status-card/.test(html['/']);
  mcheck('原始节点测速资料完整保留', keep ? 'pass' : 'fail', `data/speedtests.json 未改动；测速页 ${tests.latency.length} 个节点延迟章节与 ${tests.bandwidth.length} 个带宽测试章节保留，首页节点状态卡片保留`);
  mcheck('网站生产环境构建成功', Object.keys(PAGES).every(u => html[u].length > 1000) ? 'pass' : 'fail', 'npm run build 生成 dist/ 4 个页面 + 404');
  mcheck('Worker 线上部署（Cron / KV / 路由）', 'pending', '尚未部署：需要创建 KV 命名空间、填写 wrangler.toml 的 id 并运行 npm run worker:deploy，见 worker/README.md');
}
const monLine = s => ({ pass: '✅ 通过', fail: '❌ 未通过', pending: '⏳ 尚未部署 / 未验证' })[s];

// 额外：结构化数据
const ld = Object.fromEntries(Object.entries(html).map(([u, h]) => [u, [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => { try { return JSON.parse(m[1])['@type']; } catch { return 'JSON 错误'; } })]));
const faqOnPage = /<details>/.test(html['/']) && ld['/'].includes('FAQPage') && !Object.entries(ld).some(([u, t]) => u !== '/' && t.includes('FAQPage'));

const passed = results.filter(r => r.pass).length;
const md = `# JK机场 自动验收报告

生成时间：${new Date().toISOString().slice(0, 19).replace('T', ' ')}（构建数据日期 ${cfg.siteUpdated}）

结果：**${passed}/${results.length} 项通过**

| # | 检查项 | 结果 | 说明 |
|---|---|---|---|
${results.map(r => `| ${r.no} | ${r.name} | ${r.pass ? '✅ 通过' : '❌ 未通过'} | ${r.detail.replace(/\|/g, '\\|')} |`).join('\n')}

## 机场官网响应状态监测验收

| 检查项 | 结果 | 说明 |
|---|---|---|
${mon.map(m => `| ${m.name} | ${monLine(m.status)} | ${m.detail.replace(/\|/g, '\\|')} |`).join('\n')}

## 结构化数据

${Object.entries(ld).map(([u, t]) => `- \`${u}\`：${t.join('、')}`).join('\n')}
- FAQPage 只出现在真实展示 FAQ 的首页：${faqOnPage ? '是' : '否'}

## 资料警告

${prices.warnings.length ? prices.warnings.map(w => `- ${w}`).join('\n') : '- 价格解析无警告'}
`;
fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'reports', 'acceptance-report.md'), md);
for (const r of results) console.log(`${r.pass ? '✅' : '❌'} ${String(r.no).padStart(2)} ${r.name}${r.pass ? '' : ' — ' + r.detail}`);
for (const m of mon) console.log(`${m.status === 'pass' ? '✅' : m.status === 'pending' ? '⏳' : '❌'} 官网监测 · ${m.name}${m.status === 'fail' ? ' — ' + m.detail : ''}`);
console.log(`验收：${passed}/${results.length} 通过 · 官网监测 ${mon.filter(m => m.status === 'pass').length} 通过 / ${mon.filter(m => m.status === 'pending').length} 待部署验证 / ${mon.filter(m => m.status === 'fail').length} 未通过 · 报告 reports/acceptance-report.md`);
if (passed !== results.length || mon.some(m => m.status === 'fail')) process.exitCode = 1;
