// JK机场 全站配置
export default {
  url: 'https://jkjichang.blog',
  name: 'JK机场',
  nameEn: 'JK Airport Recommend',
  locale: 'zh_CN',
  // 网站内容更新日期（页面页尾“更新时间”、sitemap lastmod）
  siteUpdated: '2026-12-19',
  // 首次发布日期（Article 结构化数据 datePublished）
  published: '2026-12-19',
  // 价格资料库：更换新版资料库后修改此处，再运行 npm run build
  sourceFile: '机场资料库_34家_全部已核实_2026-12-19.md',
  // IndexNow 密钥（同名 .txt 文件会自动输出到站点根目录）
  indexNowKey: '6f3b9c2e8a14475d9e0b7c51a2d4f8e3',
  // 首页“最低价格起点”展示的两个入门套餐品牌
  lowestPriceBrands: ['可信云', '快狸'],
  // 机场推荐排名（站长编辑排序，数组顺序即第 1 名、第 2 名……；名称须与资料库章节标题一致）
  // 注意：这是推荐排名，不是测速成绩排名
  recommendBrands: [
    '灵动云', '暮光加速', '微风网络', '飞猫云', '大佬云', '飞V', '浪网', '隐形人', '梯子云', '无忧连接',
    'Firefly', '全球云', '唯兔云', '灵猫网络', '跨界云', '闪跃', 'Sogo云', '星岛梦', '光速云', 'U1S1', '神行云',
  ],
  // 首页卡片展示前 N 名，其余名次以简表展示
  homeCardCount: 8,
  // 首页“最低价格”模块：在可信云/快狸上方展示前 N 名的价格卡片与价格优势
  priceTopCount: 9,
  // 测速页“机场官网响应状态”监测（后台检测见 worker/，部署说明见 worker/README.md）
  websiteStatus: {
    api: '/api/website-status',   // Worker 只读接口；如用 workers.dev 域名，改成完整 URL
    pollSeconds: 60,              // 前端每 60 秒读取一次缓存结果
    intervalMinutes: 10,          // 后台检测周期，须与 worker/wrangler.toml 的 crons 一致
    staleMinutes: 30,             // 超过 30 分钟未更新的结果标注“数据已过期”
    autoUpdateHours: 2,           // GitHub 定时任务的检测间隔，须与 .github/workflows/website-status.yml 的 cron 一致
    slowMs: 2000,                 // 超过 2000 ms 判定为“响应较慢”
    timeoutMs: 10000,             // 单次检测总超时
    maxRedirects: 5,              // 最多允许 5 次合法重定向
  },
  // 资料库名称 → 页面展示名称 / 英文锚点
  brandMeta: {
    灵动云: { display: '灵动云', slug: 'lingdongyun' },
    暮光加速: { display: '暮光加速', slug: 'twilight' },
    微风网络: { display: '微风网络', slug: 'weifeng' },
    飞猫云: { display: '飞猫云', slug: 'feimao' },
    大佬云: { display: '大佬云', slug: 'dalaoyun' },
    飞V: { display: 'FLYV（飞V）', slug: 'flyv' },
    浪网: { display: '浪网', slug: 'wavenet' },
    隐形人: { display: '隐形人', slug: 'invisible' },
    梯子云: { display: '梯子云', slug: 'laddercloud' },
    无忧连接: { display: '无忧连接', slug: 'wuyou' },
    Firefly: { display: 'Firefly', slug: 'firefly' },
    全球云: { display: '全球云', slug: 'quanqiuyun' },
    唯兔云: { display: '唯兔云', slug: 'weituyun' },
    灵猫网络: { display: '灵猫网络', slug: 'lingmao' },
    跨界云: { display: '跨界云', slug: 'kuajieyun' },
    闪跃: { display: '闪跃', slug: 'flashleap' },
    Sogo云: { display: 'Sogo云', slug: 'sogoyun' },
    星岛梦: { display: '星岛梦', slug: 'stardream' },
    光速云: { display: '光速云', slug: 'lightspeed' },
    U1S1: { display: 'U1S1', slug: 'u1s1' },
    神行云: { display: '神行云', slug: 'shenxingyun' },
    可信云: { display: '可信云', slug: 'kexinyun' },
    快狸: { display: '快狸', slug: 'kuaili' },
  },
};
