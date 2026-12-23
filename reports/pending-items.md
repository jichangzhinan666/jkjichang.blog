# 无法自动确认的事项（2026-12-19）

| # | 事项 | 现状 | 需要做什么 |
|---|---|---|---|
| 1 | 正式发布前重新核对结算页价格 | 价格来自资料库（核对日期 2026-12-09，可信云/快狸更新日期 2026-12-14） | 上线前打开可信云、快狸等推荐品牌结算页核对；有变动先改资料库再 `npm run build` |
| 2 | “最低月付 ¥15 起”的范围 | 推荐排名已换成 21 家（2026-12-19），可信云、快狸不在排名内；资料库中环球云 ¥12/月（70 GB）、唯兔云节假日限时 ¥14.9/月更低 | 页面写成“可信云与快狸入门小包 ¥15”，单独列出、不在排名内；唯兔云 ¥14.9 标为限时开放。如需调整，修改 `site.config.mjs` 的 `lowestPriceBrands` / `recommendBrands` |
| 3 | 飞猫云截图带 jichangjiedian.blog 水印 | 唯一能找到的飞猫云原图（`新建文件夹/12月2日的节点测试图/03_飞猫云_宽带节点实测图.png`），图注已说明水印为原始数据整理方 | 如有无水印版本，替换 `source-data/images/飞猫云 节点延迟图.png` 后运行 `npm run images` |
| 4 | 5 张截图的具体测试日期 | 原图未标注日期；按资料库记录写作“2026-11-30 至 2026-12-02 之间” | 如站长能提供具体日期，修改 `data/speedtests.json` 的 `date` / `dateShort` |
| 5 | 灵动云 Cloudflare 带宽测试日期 | 原图只有时间 01:08–01:15，没有日期，页面写“原图未标注日期” | 补充日期后修改 `data/speedtests.json` |
| 6 | 排名内 15 个品牌无测速资料 | 微风网络、大佬云、浪网、无忧连接、Firefly、全球云、唯兔云、灵猫网络、跨界云、闪跃、Sogo云、星岛梦、光速云、U1S1、神行云显示灰色“无测试数据” | 收到原始截图后按 README 第 2 步添加 |
| 7 | http→https、www→裸域 301 | 静态文件无法实现域名级跳转 | 在 Cloudflare 后台设置（见 README“部署”） |
| 9 | 官网响应状态监测 Worker 未部署 | 测速页目前显示 `npm run monitor:update` 从站长电脑得到的单次检测结果（真实访问，不会自动更新） | 想自动每 10 分钟更新：按 `worker/README.md` 创建 KV、填 id、运行 `npm run worker:deploy` |
| 10 | 飞猫云推广链接的跳转目标需要核对 | 2026-12-23 实测：flycat1.flycatvipaff.cc 返回 307 跳到 sk99.fei9sjf.xyz，该页推荐的线路域名是 civetnetfttt1（Civet 是灵猫网络的域名用词） | 向飞猫云确认推广链接是否正确；确认后把新地址写进资料库，或在 `data/monitor-overrides.json` 登记 `allowHosts` |
| 8 | IndexNow 提交 | 密钥文件已输出到 `dist/6f3b9c2e8a14475d9e0b7c51a2d4f8e3.txt` | 部署完成后运行 `npm run indexnow` |
