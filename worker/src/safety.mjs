// 检测地址安全校验：只允许公开 HTTPS 域名，拒绝本地地址、私有网络与云平台元数据地址
// Worker 与本地 Node 脚本共用，不依赖任何平台 API

const BLOCKED_SUFFIX = ['.localhost', '.local', '.internal', '.lan', '.home.arpa', '.intranet', '.corp'];
const BLOCKED_HOSTS = new Set(['localhost', 'metadata', 'metadata.google.internal', 'metadata.azure.com', 'instance-data', 'instance-data.ec2.internal']);
const MULTI_SUFFIX = new Set(['com.cn', 'net.cn', 'org.cn', 'gov.cn', 'com.hk', 'com.tw', 'org.tw', 'co.uk', 'org.uk', 'co.jp', 'com.sg', 'com.au', 'co.kr']);

const isIPv4 = h => /^\d{1,3}(\.\d{1,3}){3}$/.test(h);
const isIPv6 = h => h.includes(':');

// IPv4 私有 / 保留 / 链路本地（含 169.254.169.254 元数据）/ 回环 / 组播
export function isPrivateIPv4(ip) {
  if (!isIPv4(ip)) return false;
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 192 && b === 0)
    || (a === 198 && (b === 18 || b === 19));
}

export function isPrivateIPv6(ip) {
  const h = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (!isIPv6(h)) return false;
  if (h === '::' || h === '::1') return true;
  if (/^f[cd]/.test(h) || /^fe[89ab]/.test(h) || /^ff/.test(h)) return true;
  const mapped = h.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? isPrivateIPv4(mapped[1]) : false;
}

// 主机名是否禁止检测（URL 解析后的 hostname，WHATWG URL 会把 0x7f.1 之类规范化为 127.0.0.1）
export function isBlockedHostname(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  if (!h || !h.includes('.')) return true;            // 无点主机名（含十进制 IP）一律拒绝
  if (isIPv4(h) || isIPv6(h)) return true;            // 官网必须是域名，不接受 IP 字面量
  if (BLOCKED_HOSTS.has(h)) return true;
  return BLOCKED_SUFFIX.some(s => h.endsWith(s));
}

// 近似可注册域名（eTLD+1），用于判断重定向是否仍在同一官网域名下
export function registrableDomain(hostname) {
  const p = String(hostname).toLowerCase().replace(/\.$/, '').split('.');
  if (p.length <= 2) return p.join('.');
  const last2 = p.slice(-2).join('.');
  return MULTI_SUFFIX.has(last2) ? p.slice(-3).join('.') : last2;
}

export function hostAllowed(hostname, baseHost, allowHosts = []) {
  const h = hostname.toLowerCase();
  if (h === baseHost.toLowerCase() || allowHosts.some(x => h === x.toLowerCase() || h.endsWith('.' + x.toLowerCase()))) return true;
  return registrableDomain(h) === registrableDomain(baseHost);
}

// 校验白名单里的检测地址：HTTPS、默认端口、无账号、无参数与推广代码、公开域名
export function validateMonitorUrl(raw) {
  let u;
  try { u = new URL(String(raw)); } catch { return { ok: false, reason: '检测地址格式错误' }; }
  if (u.protocol !== 'https:') return { ok: false, reason: '检测地址必须使用 HTTPS' };
  if (u.username || u.password) return { ok: false, reason: '检测地址不能包含账号信息' };
  if (u.port && u.port !== '443') return { ok: false, reason: '检测地址只允许默认 443 端口' };
  if (u.search || u.hash) return { ok: false, reason: '检测地址不能带参数或推广代码，请使用官方公开首页' };
  if (isBlockedHostname(u.hostname)) return { ok: false, reason: '检测地址为本地、内网、IP 或保留地址，已拒绝' };
  return { ok: true, url: u.href, host: u.hostname };
}
