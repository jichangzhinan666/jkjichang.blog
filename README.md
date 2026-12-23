# JK机场 · jkjichang.blog

2026—2027 机场推荐轻量站：首页速览、机场推荐价格表、测速与网络状态、关于本站，共 4 个页面。零依赖，只需 Node ≥ 20；图片处理脚本使用 Windows PowerShell 自带的 System.Drawing。

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm run build` | 资料库解析价格 → 生成官网检测白名单 → 生成页面 → 检测逻辑单元测试 → 自动验收（`reports/acceptance-report.md`） |
| `npm run serve` | 本地预览 http://localhost:4390（`/api/website-status` 读取本地检测结果） |
| `npm run monitor:local` | 在本机对官网白名单做一次真实检测，结果只供本地预览，不会部署 |
| `npm run monitor:update` | 从本机实际访问 21 家官网，把响应时间、状态码、检测时间写入 `data/website-status.json` 并重新构建；提交推送后线上更新 |
| GitHub 定时任务 | `.github/workflows/website-status.yml` 约每 2 小时自动运行 `monitor:update` 并提交，线上随之更新；在 GitHub 的 Actions 页可手动触发或停用 |
| `npm run monitor:test` | 官网检测状态判断的单元测试（不访问网络） |
| `npm run worker:deploy` | 部署官网响应状态监测 Worker（首次部署见 `worker/README.md`） |
| `npm run images` | 原始截图 → `public/images/speed/`，并重新生成 OG 图与图标（更换截图后运行） |
| `npm run indexnow` | **上线后**向 IndexNow（Bing）提交 sitemap 中的 URL；`node scripts/indexnow.mjs --dry` 只预览 |

## 数据从哪里来

- **价格**：`source-data/机场资料库_34家_全部已核实_2026-12-19.md` → `scripts/sync-prices.mjs` 自动解析 → `data/prices.json`。页面模板不写死任何价格。
- **测速**：`data/speedtests.json`（数值取自原始截图，并与资料库“节点测速与实测”章节核对）。
- **截图原图**：`source-data/images/`。

## 更新资料

1. 价格：把新版资料库放进 `source-data/`，修改 `site.config.mjs` 的 `sourceFile` 和 `siteUpdated`，运行 `npm run build`。
2. 测速截图：原图放进 `source-data/images/`，在 `data/speedtests.json` 增改记录（`image.src` / `image.out`），运行 `npm run images` 后 `npm run build`。
3. 推荐品牌：修改 `site.config.mjs` 的 `recommendBrands` / `brandMeta`（名称需与资料库章节标题一致）。

## 部署（Cloudflare Pages）

- 构建命令 `node scripts/sync-prices.mjs && node scripts/build.mjs`，输出目录 `dist`（图片已在 `public/` 中生成，CI 上无需 PowerShell）。
- `dist/_headers`、`dist/_redirects` 自动生效。
- http→https 与 www→裸域的 301：在 Cloudflare 后台开启 **Always Use HTTPS**，并添加重定向规则 `www.jkjichang.blog/*` → `https://jkjichang.blog/$1`（301）。
- 上线后：在 Bing Webmaster Tools 提交 `https://jkjichang.blog/sitemap.xml`，再运行 `npm run indexnow`。
