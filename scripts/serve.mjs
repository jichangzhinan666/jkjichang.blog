// 本地预览：node scripts/serve.mjs [端口]（模拟 Cloudflare Pages 的目录 index 与 404）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = Number(process.argv[2] || 4390);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json' };

const MONITOR_CACHE = path.resolve(DIST, '..', '.monitor-cache', 'website-status.json');

http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // 本地模拟 Worker 只读接口：只返回 npm run monitor:local 写入的真实检测结果；没有结果时返回 404（页面显示“等待检测”）
  if (url === '/api/website-status') {
    if (!fs.existsSync(MONITOR_CACHE)) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"error":"no local monitor data"}'); }
    const data = JSON.parse(fs.readFileSync(MONITOR_CACHE, 'utf8'));
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ...data, serverTime: new Date().toISOString() }));
  }
  let file = path.join(DIST, url);
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!url.endsWith('/')) { res.writeHead(301, { Location: url + '/' }); return res.end(); }
    file = path.join(file, 'index.html');
  }
  if (!fs.existsSync(file)) { res.writeHead(404, { 'Content-Type': types['.html'] }); return res.end(fs.readFileSync(path.join(DIST, '404.html'))); }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`JK机场 预览：http://localhost:${port}`));
