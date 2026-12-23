# 机场官网响应状态监测 Worker 部署说明

测速页「机场官网响应状态」表格的数据来源。网站本身仍是 Cloudflare Pages 静态站。这个独立 Worker 负责：

- **后台检测（Cron Triggers，默认每 10 分钟一次）**：按白名单 `src/targets.json` 对各品牌的官方公开首页发起 GET 请求，把结果写入 KV。
- **只读接口 `GET /api/website-status`**：返回 KV 里最近一次检测结果，以及服务器时间 `serverTime`。接口不接受 URL 参数，也没有手动触发检测的入口。前端每 60 秒读一次，「刷新状态」按钮同样只读缓存。

> 当前状态：**尚未部署**。部署前，网站上的表格会显示「等待检测」「地址待核实」，不会显示任何推测数据。

## 一、检测规则

| 项目 | 规则 |
|---|---|
| 检测地址 | 只用白名单里的官方公开首页（`monitorUrl`），不用带推广参数的注册链接 |
| 地址来源 | `data/monitor-overrides.json` 中人工核实的地址、资料库品牌章节的「官网」字段，或资料库总表已核实的官网入口首页（去掉推广参数） |
| 安全限制 | 只允许 HTTPS、默认 443 端口；拒绝 IP 字面量、localhost、内网、链路本地（含 169.254.169.254 元数据）和 `.internal` 等地址 |
| DNS | 可选 DoH 预检查（1.1.1.1）：识别 NXDOMAIN，以及解析到内网地址的情况 |
| 重定向 | 手动逐跳校验，最多 5 次。只允许同一可注册域名，或 `allowHosts` 里登记的域名；否则判为「跳转待核实」 |
| 超时 | 单次检测总超时 10 秒 |
| 证书 | 使用平台默认的证书验证，不跳过 |
| 响应时间 | 从发出第一个 HTTP 请求到收到最终响应头的耗时（ms），不是本地 Ping、节点延迟或完整网页加载时间 |
| 行为限制 | 不登录、不注册、不支付，也不绕过人机验证；每个品牌每 10 分钟只请求一次首页 |

状态判断：

| 状态 | 条件 |
|---|---|
| 绿「正常访问」 | 2xx，且耗时 ≤ 2000 ms |
| 黄「响应较慢」 | 2xx，且耗时 > 2000 ms |
| 橙「访问受限 / 需要验证 / 跳转待核实」 | 401 / 403 / 429、人机验证页、跳到未登记的域名或非 HTTPS 地址 |
| 红「连接超时 / 解析失败 / 证书异常 / 访问异常 / 服务器异常」 | 超时、DNS 失败、证书失败、连接失败、404 / 410 等 4xx、5xx、重定向循环或次数过多 |
| 灰「等待检测 / 暂无数据 / 地址待核实 / 数据已过期」 | 未检测、缺少已核实地址、本轮配额不足，或超过 30 分钟未更新 |

## 二、部署步骤

需要 Node.js，以及 jkjichang.blog 已经由 Cloudflare 托管 DNS。

1. 在项目根目录生成白名单：

```powershell
npm run build
```

2. 登录 Cloudflare：

```powershell
cd worker
npx wrangler login
```

3. 创建 KV 命名空间：

```powershell
npx wrangler kv namespace create STATUS_KV
```

   把输出里的 `id` 填到 `wrangler.toml` 的 `REPLACE_WITH_KV_NAMESPACE_ID`。

4. 部署：

```powershell
npx wrangler deploy
```

   部署后会自动启用 `wrangler.toml` 里的 Cron（`*/10 * * * *`），以及路由 `jkjichang.blog/api/website-status*`。

5. 等第一次 Cron 执行（最多 10 分钟），然后检查接口：

```powershell
curl.exe https://jkjichang.blog/api/website-status
```

   返回里出现 `"source":"worker"` 和 `generatedAt` 即为成功。打开测速页，标题会自动变成「机场官网实时响应状态」，并显示自动更新提示。

如果不能给 jkjichang.blog 配路由，可以删掉 `routes`，改用 workers.dev 域名。这时需要同时修改两处，再重新构建并部署网站：

- `site.config.mjs` 的 `websiteStatus.api`，改成完整的 `https://<worker名>.<子域>.workers.dev/api/website-status`；
- `wrangler.toml` 的 `ALLOWED_ORIGIN`，保持为网站域名。

## 三、本地验证

```powershell
npx wrangler dev --test-scheduled
```

另开一个终端，手动触发一次 Cron：

```powershell
curl.exe "http://localhost:8787/__scheduled?cron=*/10+*+*+*+*"
```

再读取结果：

```powershell
curl.exe http://localhost:8787/api/website-status
```

不用 wrangler 也可以验证检测逻辑：

- `npm run monitor:test`：单元测试，用构造的响应验证状态判断，不访问网络。
- `npm run monitor:local`：在本机对白名单做一次真实检测。结果写入 `.monitor-cache/`，供 `npm run serve` 的本地接口读取；这个目录不会被部署。

## 四、调整配置

| 要改什么 | 位置 |
|---|---|
| 检测周期 | `wrangler.toml` 的 `crons`，同时改 `site.config.mjs` 的 `websiteStatus.intervalMinutes` |
| 慢速阈值、超时、重定向次数、过期时间 | `site.config.mjs` 的 `websiteStatus`；修改后 `npm run build`，再重新部署 Worker |
| 子请求预算 | `SUBREQUEST_BUDGET`：免费版每次调用上限 50 个子请求，默认 45；付费版可调高。配额不足时，本轮没轮到的品牌保留上次结果，下一轮从它开始 |
| 并发数 | `CONCURRENCY`，默认 4 |
| 关闭 DNS 预检查 | `DNS_CHECK = "false"`，可节省子请求 |

## 五、补充官网检测地址

21 个品牌都已有检测地址：FLYV（飞V）用资料库的「官网」字段（`https://flyv.site`），其余 20 个用已核实的官网入口首页（去掉推广参数）。

要换成其他官方首页，填到 `data/monitor-overrides.json`：

```json
{ "sites": { "灵动云": { "monitorUrl": "https://官方首页域名/", "allowHosts": [] } } }
```

然后在项目根目录运行 `npm run build`，再运行 `npm run worker:deploy`。白名单是打包进 Worker 的，所以改了地址必须重新部署 Worker。
