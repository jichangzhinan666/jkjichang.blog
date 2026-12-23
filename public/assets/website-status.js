/* JK机场：机场官网响应状态（前端只读取后台检测缓存，不直接请求各品牌官网） */
(function () {
  var box = document.getElementById('ws');
  if (!box || !window.fetch) return;
  var API = box.getAttribute('data-api');
  var POLL = Number(box.getAttribute('data-poll')) * 1000 || 60000;
  var STALE_MIN_DEFAULT = Number(box.getAttribute('data-stale')) || 30;
  var table = box.querySelector('.ws-table');
  var rows = [].slice.call(table.querySelectorAll('tbody tr[data-id]'));
  var emptyRow = table.querySelector('tbody tr.ws-empty');
  var $ = function (id) { return document.getElementById(id); };
  var titleEl = $('status-table'), timeEl = $('ws-updated'), hintEl = $('ws-hint'), noticeEl = $('ws-notice'), regionEl = $('ws-region'), btn = $('ws-refresh');
  // 构建时已填入表格的单次检测结果（定时任务或站长手动运行，真实访问所得）
  var SNAP = box.getAttribute('data-snap'), snapNotice = noticeEl.textContent;
  var STATES = { ok: 1, slow: 1, limited: 1, error: 1, nodata: 1 };
  var filter = 'all', loading = false, lastData = null, cooldownUntil = 0;

  // 北京时间（UTC+8）格式化
  var dtf = null;
  try { dtf = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }); } catch (e) {}
  function fmt(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '—';
    if (!dtf || !dtf.formatToParts) return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    var p = {}; dtf.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day + ' ' + (p.hour === '24' ? '00' : p.hour) + ':' + p.minute + ':' + p.second;
  }
  function text(el, s) { if (el) el.textContent = s; }

  function setRow(tr, r, staleMs, serverNow) {
    var st = tr.querySelector('.ws-st'), lb = tr.querySelector('.ws-lb');
    var msEl = tr.querySelector('.ws-ms'), codeEl = tr.querySelector('.ws-code'), tEl = tr.querySelector('.ws-time');
    var state = r && STATES[r.state] ? r.state : 'nodata';
    var label = r && r.label ? r.label : '等待检测';
    var stale = false;
    if (r && r.checkedAt && serverNow && serverNow - Date.parse(r.checkedAt) > staleMs) { stale = true; state = 'nodata'; label = '数据已过期'; }
    tr.setAttribute('data-state', state);
    st.className = 'ws-st st-' + state;
    text(lb, label);
    st.title = r ? ((stale ? '上次检测结果：' + (r.label || '') + '。' : '') + (r.detail || '')) : '';
    text(msEl, r && typeof r.ms === 'number' ? r.ms + ' ms' : '—');
    text(codeEl, r && typeof r.code === 'number' ? String(r.code) : '—');
    text(tEl, r && r.checkedAt ? fmt(r.checkedAt) + (stale ? '（已过期）' : '') : '—');
    tEl.classList.toggle('is-stale', stale);
  }

  // 入口地址已核实、但没有可自动检测的官方首页：保留青色「地址已核实」，不当作检测结果
  function keepVerified(tr, r) { return tr.hasAttribute('data-verified') && r.state === 'nodata' && !r.checkedAt; }

  function counts() {
    var c = { all: rows.length, ok: 0, slow: 0, limited: 0, error: 0, nodata: 0 };
    rows.forEach(function (tr) { c[tr.getAttribute('data-state')]++; });
    text($('ws-c-all'), c.all); text($('ws-c-ok'), c.ok); text($('ws-c-slow'), c.slow); text($('ws-c-error'), c.error); text($('ws-c-other'), c.limited + c.nodata);
    [].forEach.call(box.querySelectorAll('.ws-filter button'), function (b) { var n = b.querySelector('i'); if (n) n.textContent = c[b.getAttribute('data-f')]; });
  }

  function applyFilter() {
    var shown = 0;
    rows.forEach(function (tr) { var on = filter === 'all' || tr.getAttribute('data-state') === filter; tr.hidden = !on; if (on) shown++; });
    if (emptyRow) emptyRow.hidden = shown > 0;
    [].forEach.call(box.querySelectorAll('.ws-filter button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === filter)); });
  }

  function showSnapshot() {
    text(timeEl, fmt(SNAP));
    var every = Number(box.getAttribute('data-snap-hours')) || 2;
    var age = Math.floor((Date.now() - Date.parse(SNAP)) / 3600000);
    text(hintEl, '约每 ' + every + ' 小时自动检测');
    text(regionEl, box.getAttribute('data-snap-region') || '');
    // 连续错过几次自动更新时，明确提示数据已过期
    text(noticeEl, snapNotice + (age >= every * 3 ? '（注意：已 ' + age + ' 小时未更新，数据已过期）' : ''));
    noticeEl.hidden = false;
    counts(); applyFilter();
  }

  function apply(data) {
    // 接口没有比页面内置结果更新的数据时，保留页面内置的单次检测结果
    if (SNAP && !lastData && !(Date.parse(data.generatedAt) > Date.parse(SNAP))) return showSnapshot();
    lastData = data;
    var serverNow = Date.parse(data.serverTime) || Date.now();
    var staleMs = (Number(data.staleMinutes) || STALE_MIN_DEFAULT) * 60000;
    var byId = {};
    (data.results || []).forEach(function (r) { if (r && r.id) byId[r.id] = r; });
    rows.forEach(function (tr) { var r = byId[tr.getAttribute('data-id')]; if (r && !keepVerified(tr, r)) setRow(tr, r, staleMs, serverNow); });
    var has = data.generatedAt && (data.results || []).length;
    var fresh = has && serverNow - Date.parse(data.generatedAt) <= staleMs;
    var live = fresh && data.source === 'worker';
    text(titleEl, live ? '机场官网实时响应状态' : '机场官网响应状态');
    text(timeEl, has ? fmt(data.generatedAt) + (fresh ? '' : '（已过期）') : '等待首次检测');
    text(regionEl, data.region || '服务端检测');
    if (!has) {
      text(hintEl, '后台检测尚未产生结果');
      text(noticeEl, '监测服务尚未返回检测结果，「地址已核实」只表示官网入口地址已核对，不代表官网当前可以访问。');
    } else if (data.source === 'local') {
      text(hintEl, '本地开发检测数据（后台自动检测尚未部署）');
      text(noticeEl, '当前显示的是本地开发环境手动运行的一次真实检测结果，仅用于预览，不会自动更新。');
    } else if (!fresh) {
      text(hintEl, '后台检测超过 ' + (staleMs / 60000) + ' 分钟未更新');
      text(noticeEl, '检测结果已超过 ' + (staleMs / 60000) + ' 分钟未更新，下表保留上次检测记录并标注「数据已过期」。');
    } else {
      text(hintEl, '后台每 ' + (data.intervalMinutes || 10) + ' 分钟检测一次 · 本页每 ' + (POLL / 1000) + ' 秒自动读取最新结果');
      text(noticeEl, '');
    }
    noticeEl.hidden = !noticeEl.textContent;
    counts(); applyFilter();
  }

  function noService() {
    if (lastData) { apply(lastData); text(noticeEl, '暂时无法读取监测服务，下表为上次读取的检测记录。'); noticeEl.hidden = false; return; }
    if (SNAP) return showSnapshot();
    text(timeEl, '暂无数据');
    text(hintEl, '自动检测尚未部署或暂时不可用');
    text(noticeEl, '暂时无法读取官网监测服务（后台检测可能尚未部署），「地址已核实」只表示官网入口地址已核对，不代表官网当前可以访问。');
    noticeEl.hidden = false;
    counts(); applyFilter();
  }

  function load(manual) {
    if (loading) return;
    if (manual && SNAP && !lastData) { location.reload(); return; }
    loading = true;
    box.classList.add('is-loading');
    if (manual) { btn.disabled = true; text(btn.querySelector('span'), '读取中…'); }
    var started = Date.now();
    fetch(API, { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(apply, noService)
      .then(function () {
        var wait = manual ? Math.max(0, 400 - (Date.now() - started)) : 0;
        setTimeout(function () {
          loading = false;
          box.classList.remove('is-loading');
          text(btn.querySelector('span'), '刷新状态');
          // 刷新只读取缓存；10 秒冷却，避免频繁请求接口
          cooldownUntil = manual ? Date.now() + 10000 : cooldownUntil;
          btn.disabled = Date.now() < cooldownUntil;
          if (btn.disabled) setTimeout(function () { btn.disabled = false; }, cooldownUntil - Date.now());
        }, wait);
      });
  }

  btn.addEventListener('click', function () { if (Date.now() >= cooldownUntil) load(true); });
  [].forEach.call(box.querySelectorAll('.ws-filter button'), function (b) {
    b.addEventListener('click', function () { filter = b.getAttribute('data-f'); applyFilter(); });
  });
  load(false);
  setInterval(function () { if (!document.hidden) load(false); }, POLL);
})();
