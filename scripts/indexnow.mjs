// 上线后手动运行：node scripts/indexnow.mjs [--dry]
// 读取 dist/sitemap.xml，向 IndexNow（Bing 等）提交全部 URL。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cfg from '../site.config.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sm = fs.readFileSync(path.join(ROOT, 'dist', 'sitemap.xml'), 'utf8');
const urlList = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).filter(u => !/\.(webp|jpg|png)$/.test(u));
const host = new URL(cfg.url).host;
const body = { host, key: cfg.indexNowKey, keyLocation: `${cfg.url}/${cfg.indexNowKey}.txt`, urlList };

if (process.argv.includes('--dry')) {
  console.log(JSON.stringify(body, null, 2));
} else {
  const keyCheck = await fetch(body.keyLocation).then(r => r.ok ? r.text() : '').catch(() => '');
  if (keyCheck.trim() !== cfg.indexNowKey) { console.error(`密钥文件 ${body.keyLocation} 无法访问或内容不符，请先部署后再提交。`); process.exit(1); }
  const res = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
  console.log(`IndexNow: HTTP ${res.status} · 提交 ${urlList.length} 个 URL`);
}
