# JK机场 自动验收报告

生成时间：2026-12-23 08:29:36（构建数据日期 2026-12-19）

结果：**15/15 项通过**

| # | 检查项 | 结果 | 说明 |
|---|---|---|---|
| 1 | 首页明确突出 JK机场推荐 | ✅ 通过 | Title/H1 以“JK机场推荐”开头，正文出现 3 次 |
| 2 | 2026—2027 关键词自然出现 | ✅ 通过 | 出现次数：/ 7，/airport-recommend/ 3，/speed-test/ 1，/about/ 1（首页 3–15 次视为自然） |
| 3 | 首页 Title、H1、Meta Description 正确 | ✅ 通过 | Title：JK机场推荐｜2026—2027机场推荐速览：最低价格、节点测速与网络状态｜H1：JK机场推荐：2026—2027年度机场选择与节点测速参考 |
| 4 | 机场推荐页与首页不重复 | ✅ 通过 | 正文相似度：/ vs /airport-recommend/ = 13.0%；/ vs /speed-test/ = 10.5%；/airport-recommend/ vs /speed-test/ = 6.4%；Title/H1/Description 各不相同：true |
| 5 | 最低价格正确（与资料库一致） | ✅ 通过 | 可信云 月付小包 ¥15/月（资料库核对 2026-12-09）；快狸 月狸月付小套餐 ¥15/月（资料库核对 2026-12-09）。注：资料库全部 34 家中更低的有 环球云 ¥12、唯兔云 ¥14.9；页面将 ¥15 表述为可信云、快狸的入门小包价格（不在推荐排名内），未写成“全网最低”或“推荐品牌最低”，唯兔云 ¥14.9 标为限时开放 |
| 6 | ¥15 小套餐标明流量 | ✅ 通过 | 可信云：¥15/月 · 60 GB/月；快狸：¥15/月 · 50 GB/月 |
| 7 | 常规套餐价格单独展示 | ✅ 通过 | 可信云 常规 ¥25/月起（基础版 Basic 150 GB）；快狸 常规 ¥22/月起（小狸基础版 100 GB） |
| 8 | 测速截图与品牌对应 | ✅ 通过 | 7 张截图的文件名、Alt 品牌名与时段全部对应（飞猫云使用资料文件夹中的独立原图） |
| 9 | 测试日期准确 | ✅ 通过 | 灵动云节点延迟 2026-11-29（原图日期）；其余 5 张为资料库记录的 2026-11-30 至 2026-12-02 之间；灵动云 Cloudflare 带宽图标注“原图未标注日期” |
| 10 | 在线状态未被误写成实时状态 | ✅ 通过 | 所有“实时”字样均为否定或说明语境；状态统一称为“最近一次测试记录 / 历史在线状态” |
| 11 | 手机端基础配置 | ✅ 通过 | viewport 正确、无固定超宽元素；表格使用横向滚动容器（浏览器 375px 实测见报告说明） |
| 12 | 图片 Alt 完整 | ✅ 通过 | 13 个 <img> 均有描述性 Alt 与 width/height |
| 13 | Sitemap 包含全部重要页面 | ✅ 通过 | sitemap：https://jkjichang.blog/、https://jkjichang.blog/airport-recommend/、https://jkjichang.blog/speed-test/、https://jkjichang.blog/about/；robots.txt 已声明 Sitemap |
| 14 | Canonical 正确 | ✅ 通过 | 4 个页面 canonical 与 og:url 均为 https://jkjichang.blog 下的带斜杠规范地址 |
| 15 | 无重复内容与无效链接 | ✅ 通过 | 全部内部链接与锚点可访问；每页 1 个 H1；推广外链均带 rel="sponsored nofollow noopener" |

## 机场官网响应状态监测验收

| 检查项 | 结果 | 说明 |
|---|---|---|
| 原有节点测速表格已替换 | ✅ 通过 | 新表头：机场品牌 / 官网响应状态 / 响应时间 / HTTP 状态码 / 最近检测时间 / 官网入口；旧表头（测试日期/时段/节点/响应/超时/响应率/平均延迟）已从该区域移除 |
| 所有品牌顺序保持不变 | ✅ 通过 | 21 行，顺序与推荐排名一致：lingdongyun、twilight、weifeng、feimao、dalaoyun、flyv、wavenet、invisible、laddercloud、wuyou、firefly、quanqiuyun、weituyun、lingmao、kuajieyun、flashleap、sogoyun、stardream、lightspeed、u1s1、shenxingyun |
| 品牌详情页链接正常 | ✅ 通过 | 品牌名全部链接到 /airport-recommend/#品牌锚点，锚点存在 |
| 官网推广链接保持不变 | ✅ 通过 | 「访问官网 ↗」使用资料库原推广链接（含推广参数），target="_blank"，rel="sponsored nofollow noopener noreferrer" |
| 官网检测地址与推广地址分离 | ✅ 通过 | 检测地址 21 个（灵动云 https://varnexa.lingdongaff.com/；暮光加速 https://varnexa.twilightaff.com/；微风网络 https://edp01.breezenetaff.com/；飞猫云 https://flycat1.flycatvipaff.cc/；大佬云 https://a01vipaff.dalaoyunaff.com/；FLYV（飞V） https://flyv.site/；浪网 https://varnexa.wavenetaff.com/；隐形人 https://varnexa.invisibleaff.com/；梯子云 https://tiziy01.ladderaff.com/；无忧连接 https://wep01.worryfreeaff.com/；Firefly https://vip02.fireflyaff.com/；全球云 https://n3oplhjnm.quanqiugttt1.club/；唯兔云 https://fast.v2yunvipaff.com/；灵猫网络 https://vip02.civetaff.com/；跨界云 https://vip02.kuajieaff.com/；闪跃 https://vip02.flashleapaff.com/；Sogo云 https://wzjc.sogoyunaff.cc/；星岛梦 https://vip05.xdmaffvip.com/；光速云 https://eszqd.guangzssytt.cyou/；U1S1 https://pkdj7.vipaff.cc/；神行云 https://a01vipaff.shenxingaff.com/），均为官网或已核实入口的首页，不含推广参数；没有检测地址的品牌 0 个 |
| 页面检测结果与实测记录一致 | ✅ 通过 | 21 个品牌的状态、响应时间、状态码、检测时间逐项等于 data/website-status.json（npm run monitor:update 实际访问所得，2026-12-23T08:29:34.370Z），页面已注明检测时间、检测地点与非实时 |
| 定时自动检测已配置 | ✅ 通过 | GitHub 定时任务每 2 小时检测一次，页面标注每 2 小时 |
| 地址核实状态与资料库一致 | ✅ 通过 | 「地址已核实」21 个，逐一对应资料库总表“资料核实”栏；不计入「正常访问」 |
| 真实 HTTP 检测功能已实现 | ✅ 通过 | Worker（Cron + KV）与本地脚本共用 worker/src/checker.mjs：GET 官方首页、逐跳校验重定向、10 秒总超时、HTTPS 证书正常验证。本地真实检测（2026-12-23T08:29:34.370Z）：灵动云 HTTP 200 · 175 ms；暮光加速 HTTP 200 · 140 ms；微风网络 HTTP 200 · 169 ms；飞猫云 HTTP 200 · 295 ms；大佬云 HTTP 200 · 360 ms；飞V HTTP 200 · 601 ms；浪网 HTTP 200 · 225 ms；隐形人 HTTP 200 · 187 ms；梯子云 HTTP 200 · 154 ms；无忧连接 HTTP 200 · 399 ms；Firefly HTTP 200 · 178 ms；全球云 HTTP 200 · 614 ms；唯兔云 HTTP 200 · 221 ms；灵猫网络 HTTP 200 · 838 ms；跨界云 HTTP 200 · 3686 ms；闪跃 HTTP 200 · 89 ms；Sogo云 HTTP 200 · 796 ms；星岛梦 HTTP 200 · 172 ms；光速云 HTTP 200 · 814 ms；U1S1 HTTP 200 · 140 ms；神行云 HTTP 200 · 337 ms。线上 Worker 检测：尚未部署，未验证 |
| 响应时间来源真实 | ✅ 通过 | 响应时间 = 第一次发出 HTTP 请求到收到最终响应头的时间差（检测服务器时钟），单元测试已验证含重定向的计时 |
| 状态判断逻辑正确 | ✅ 通过 | 单元测试 55/55 通过（2xx/慢速/401/403/429/验证页/404/410/5xx/证书/DNS/超时/重定向循环/跨域跳转/内网地址/配额） |
| 403 及 429 不会被误判为官网失效 | ✅ 通过 | 401/403/429 判为橙色「访问受限」，带验证页特征时为「需要验证」 |
| Worker 实时更新机制（可选） | ⏳ 尚未部署 / 未验证 | 代码已实现：Cron 每 10 分钟后台检测，前端每 60 秒读取缓存，刷新按钮只读取缓存并有 10 秒冷却。Cron 线上执行：尚未部署，未验证 |
| 缓存逻辑正常 | ⏳ 尚未部署 / 未验证 | 代码已实现：检测结果写入 KV，接口只读 KV 并做 30 秒边缘缓存，忽略查询参数，不提供触发检测的入口；本地预览接口已验证读取缓存。KV 线上读写：尚未部署，未验证 |
| 筛选功能正常 | ✅ 通过 | 6 个筛选按钮（全部品牌 / 正常访问 / 响应较慢 / 访问受限 / 访问异常 / 暂无数据），浏览器中已点击验证 |
| 无随机模拟数据 | ✅ 通过 | 源码无 Math.random；静态页面的响应时间、状态码与检测时间只取自实测记录，没有实测的品牌留空 |
| 无过期数据冒充实时数据 | ✅ 通过 | 静态标题为「机场官网响应状态」；只有 Worker 结果在 30 分钟内时才显示「实时」标题与自动更新提示；超过 30 分钟保留上次记录并标注「数据已过期」，过期判断使用接口返回的服务器时间 |
| 移动端显示正常 | ✅ 通过 | 手机端表格转为品牌状态卡片（品牌、状态、响应时间、检测时间、访问官网按钮）；浏览器 375px 实测无横向溢出 |
| 原始节点测速资料完整保留 | ✅ 通过 | data/speedtests.json 未改动；测速页 6 个节点延迟章节与 1 个带宽测试章节保留，首页节点状态卡片保留 |
| 网站生产环境构建成功 | ✅ 通过 | npm run build 生成 dist/ 4 个页面 + 404 |
| Worker 线上部署（Cron / KV / 路由） | ⏳ 尚未部署 / 未验证 | 尚未部署：需要创建 KV 命名空间、填写 wrangler.toml 的 id 并运行 npm run worker:deploy，见 worker/README.md |

## 结构化数据

- `/`：WebSite、Organization、FAQPage
- `/airport-recommend/`：Article、BreadcrumbList
- `/speed-test/`：Article、BreadcrumbList
- `/about/`：AboutPage、BreadcrumbList
- FAQPage 只出现在真实展示 FAQ 的首页：是

## 资料警告

- 价格解析无警告
