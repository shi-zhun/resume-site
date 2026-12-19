// ==========================================================================
// 简历内容唯一编辑入口 —— 改简历只改这个文件, 不用动 index.html 的页面结构。
//
// 怎么改:
// - 改文字: 直接改下面对应的字符串。
// - 加一段工作经历: 在 experience 数组里加一项。
// - 加一项技能: 在 skills.cards 里加一项(或给现有卡片的 tags 加一行)。
// - 加一个项目: 在 projects 数组里加一项, 再把 index.html 里项目 02 的
//   .project-slide 整块复制一份、改 id 为 `project-<这里的 id>` 并加 inert,
//   顶部切换标签会自动生成。
// - 字段名带 Html 的可以用简单 HTML(如 <strong>、<br/>); 其余字段按纯文本写入。
// - 头像照片在 public/avatar.jpg(换文件即可, 路径在 profile.avatar)。
// - 下载按钮指向的 PDF 在 public/resume.pdf(只放脱敏版, 不含手机号; 带手机号的正式版只作邮件附件)。
// ==========================================================================

export const RESUME = {
  profile: {
    name: '石准',
    brandTag: 'JAVA · AI',
    role: 'AI Agent 开发 / AI 应用开发 / 全栈开发 / Java 后端开发',
    title: 'AI Agent 开发 / AI 应用开发 / 全栈开发 / Java 后端开发',
    intentLabel: '求职意向',
    metaDescription:
      '石准的个人简历官网 —— AI Agent 开发 / AI 应用开发 / 全栈开发 / Java 后端开发，4.5 年经验。独立设计、开发并维护开源项目 DrWork（一人公司多模态 AI 助手工作台）：520+ Java 类、1234+ 条自动化测试；现就职于深圳某物联网科技公司，负责物联网设备管理平台后端。',
    city: '深圳',
    // 出生年份：档案速览卡的「年龄」按当前年份自动计算并插入（当前年份 - birthYear），改这里即可
    birthYear: 2000,
    // 手机号不进入仓库与页面：对外联系方式只保留邮箱与 GitHub / Gitee（见 README 隐私提醒）
    email: 'shi_zhun@foxmail.com',
    github: 'https://github.com/shi-zhun',
    githubText: 'github.com/shi-zhun',
    githubHandle: '@shi-zhun',
    gitee: 'https://gitee.com/shi-zhun',
    giteeText: 'gitee.com/shi-zhun',
    giteeHandle: '@shi-zhun',
    // 微信二维码：public/ 下的文件名；联系区「微信」按钮点击后弹窗展示（二维码图不含手机号）
    wechatQr: 'wechat-qr.jpg',
    wechatQrAlt: '石准的微信二维码',
    avatar: 'avatar.jpg',
    avatarAlt: '石准个人照片',
  },

  labels: {
    downloadShort: '简历下载',
    downloadResume: '简历下载',
    thanksClose: '知道了，谢谢',
  },

  // 点击「简历下载」时弹出的提示：先说明站内下载的是去敏版，完整版通过邮箱发送获取
  downloadTip: {
    eyebrow: 'Resume Download',
    title: '站内下载的是去敏版简历',
    desc: '为保护个人隐私，下载的 PDF 已去除手机号等敏感信息。如需带完整联系方式的正式版，请发送邮件至下方邮箱获取，我会尽快回复。',
    confirm: '继续下载去敏版',
    email: '发邮件获取完整版',
    cancel: '取消',
    mailSubject: '申请获取完整版简历',
    fileName: '石准-AI Agent开发-4.5年.pdf',
  },

  // 点击「微信」入口弹出的二维码弹窗文案（二维码图片见 profile.wechatQr）
  wechat: {
    eyebrow: 'WeChat',
    title: '微信扫码添加好友',
    desc: '打开微信「扫一扫」，识别二维码添加好友。',
    close: '关闭',
  },

  hero: {
    leadHtml:
      '大家好，我是软件开发时长四年半的IT练习生<strong>石准</strong>，喜欢 AI Agent 开发、AI 应用开发、全栈开发和 Java 后端开发。',
    // 档案速览卡: valueHtml 里的 <br/> 是换行
    quickFacts: [
      { label: '经验', valueHtml: '4.5 年<br/>Java 开发工程师' },
      { label: '学历', valueHtml: '怀化学院<br/>计算机科学与技术 · <span class="nowrap">本科</span>' },
      { label: '状态', valueHtml: '在职<br/>深圳某物联网科技公司' },
    ],
    stats: [
      { value: 294, suffix: '+', label: '独立提交 · 持续迭代中' },
      { value: 1234, suffix: '+', label: '后端自动化测试 · 单元与装配' },
      { value: 520, suffix: '+', label: 'Java 类 · 真实代码规模' },
      { value: 37, suffix: '+', label: 'REST 控制器 · 24+ 个前端页面' },
    ],
  },

  about: {
    statement:
      '做一个扎实的行动派',
    body:
      '在创作时，定好大致方向，先行动起来，避免空想：先搭起能跑通的主干，再在真实反馈里一轮轮校准细节。\n\n接手明确的工作时，先把目标和边界对齐再推进，进展主动同步，答应的事有回音、经手的事有闭环；遇到问题不只治标，先挖根因，再顺着同一个成因排查别处会不会也踩坑，最后固化成规则、测试或文档。日常把 AI 当作结对搭档：写代码、查资料、做初稿都让它上，但验证、判断和最终取舍始终自己来——让 AI 提效，而不是替自己思考。',
    highlights: [
      { icon: 'rocket', color: 'blue', title: '做事自驱，主动推进', text: '不用别人催，也不等不靠，主动推进，有始有终。' },
      { icon: 'workflow', color: 'violet', title: '事事有回音，件件有闭环', text: '先对齐目标再动手，进展主动同步；经手的问题查到底，做完写复盘。', delay: 100 },
      { icon: 'flask', color: 'green', title: '治标，更要治本', text: '遇到问题先挖根因，再顺着同一成因排查别处会不会也踩坑。', delay: 200 },
    ],
  },

  skills: {
    // span: bento-3(大卡, 一行两张) / bento-2(小卡, 一行三张); decor: code=代码片段装饰, chat=对话气泡装饰, 不填=无
    cards: [
      {
        span: 'bento-3', tilt: 4, icon: 'server', color: 'blue',
        title: '后端', subtitle: '响应式全链路 · 高并发 I/O', decor: 'code',
        tags: ['Java 17 · JVM 与并发', 'Spring Boot 3（WebFlux）', 'Project Reactor', 'Spring Cloud Gateway', 'Spring Data JPA / MyBatis', 'Spring Security'],
      },
      {
        span: 'bento-3', tilt: 4, icon: 'sparkles', color: 'violet', delay: 100,
        title: 'AI 应用', subtitle: 'Agent 编排 · 检索增强 · 工具循环', decor: 'chat',
        tags: ['LangChain4j', 'RAG 全链路（解析到重排）', '混合检索（向量 + BM25 / RRF）', 'Function Calling / MCP', '模型路由与熔断', 'Token 成本治理'],
      },
      {
        span: 'bento-2', tilt: 6, icon: 'database', color: 'orange',
        title: '中间件与存储', subtitle: '设备接入 · 缓存检索 · 时序数据',
        tags: ['Redis', 'Lua / 限流 / 租约锁', 'PostgreSQL', 'pgvector', 'Elasticsearch', 'Kafka', 'EMQX / MQTT', 'TDengine'],
      },
      {
        span: 'bento-2', tilt: 6, icon: 'flask', color: 'green', delay: 100,
        title: '工程化与质量', subtitle: '测试先行 · 全链路可观测',
        tags: ['JUnit 5 / Mockito', 'Testcontainers', '接口回归测试', 'Micrometer', 'Zipkin', 'Prometheus', 'Linux / Shell', 'Docker Compose'],
      },
      {
        span: 'bento-2', tilt: 6, icon: 'wrench', color: 'teal', delay: 200,
        title: '工具与协作', subtitle: 'Git 工作流 · AI 协作 · 文档沉淀',
        tags: ['Git 工作流', 'GitHub / Gitee', 'Maven / Postman', 'AI 编程代理', '需求 / 设计 / 复盘', '文档沉淀'],
      },
    ],
  },

  // 项目列表(横向切换的标签和页码计数按这个数组自动生成)。
  // links: { label, href, icon, primary?, iconAfter?, title? }; 无 href 的渲染为灰色禁用态。
  // 作品演示就是这里的跳转链接: 演示站部署到公网后把 href 换成正式地址即可(现在 DrWork 的还是本地 localhost)。
  // notes: 项目页底部的两栏说明, tags/linkLabel/linkHref 按需填写。
  projects: [
    {
      id: 'drwork',
      tabLabel: 'DrWork',
      title: 'DrWork',
      meta: '一人公司多模态 AI 助手工作台 · 个人开源 · 2026-07 至今 · 294+ 次提交',
      links: [
        { label: 'GitHub 仓库', href: 'https://github.com/shi-zhun/DrWork', icon: 'github' },
        { label: 'Gitee 仓库', href: 'https://gitee.com/shi-zhun/DrWork', icon: 'gitee' },
        { label: '项目演示站', href: 'http://localhost:5174', icon: 'arrow-up-right', primary: true, iconAfter: true },
      ],
      notes: [
        {
          title: '代表攻坚：核心功能问题解决',
          text: '围绕 Agent 模式的核心难题做系统性设计：Token 消耗可控——上下文占用可视化与摘要压缩、分模式轮次预算 + 单会话 token 上限、按会话 / 模型 / 任务记账与超限熔断；安全边界——工具按模式三态注入、命令执行七道闸 + 逐条审批、沙箱零特权执行，能力默认关闭；工作循环有始有终——轮次预算到顶明确收尾、任务清单落库、审批挂起可续跑；产物交付闭环——present_files 显式声明、产物面板与导出。',
          tags: ['Java 17', 'Spring Boot / WebFlux', 'LangChain4j', 'PostgreSQL + pgvector', 'SSE 流式输出', 'Docker'],
        },
        {
          title: '规模与质量',
          text: '520+ Java 类、37+ 个 REST 控制器、24+ 个前端页面、54+ 篇项目文档（数字为仓库实时扫描口径）；1234+ 条后端测试、58+ 条真实 HTTP 回归、前端 Lint 与包体积预算门禁。',
          linkLabel: '去仓库看真实代码',
          linkHref: 'https://github.com/shi-zhun/DrWork',
        },
      ],
    },
    {
      id: 'next',
      tabLabel: '物联网设备管理平台',
      title: '物联网设备管理平台',
      meta: '统一设备管理平台 · 后端开发 · 2025.03 至今 · 公司内部项目',
      links: [
        { label: '内部项目 · 代码不公开', icon: 'shield-check', title: '公司内部项目，代码不公开' },
        { label: '公司内部项目', href: 'https://公司内部项目', icon: 'arrow-up-right', primary: true, iconAfter: true },
      ],
      copy: {
        titleHtml: '设备在天涯海角，<br/>云端照样管得住。',
        desc: '基于 JetLinks Cloud 物联网平台二次开发的统一设备管理平台，面向全系列物联网通讯产品，覆盖设备接入、状态监控、远程运维、故障告警与报表统计；基于 WebFlux + Reactor + R2DBC 响应式架构支撑海量设备长连接与高频时序写入。主导远程控制、运营商物联网卡管理、套餐订购与数据采集核心模块从设计到上线。',
        pointsHtml: [
          '<strong>远程控制通道：</strong>WebSSH + N2N 虚拟二层网络，设备无公网 IP 也能被云端访问，替代现场运维上门。',
          '<strong>运营商卡管理：</strong>适配器模式可插拔实现，卡同步、套餐查询、停复机续费与卡设备绑定一站完成。',
          '<strong>套餐订购与支付：</strong>套餐配额建模 + 业务解耦的通用支付组件（支付单 / 业务快照 / 履约处理器），统一渠道适配层接入微信支付 APIv3（Native / JSAPI）、支付宝、云闪付，回调验签解密 + CAS 状态机幂等，定时任务兜底关单补单与履约重试。',
          '<strong>数据配额防超卖：</strong>Redis Lua 原子「判满 + 入队」+ Caffeine 多级缓存，采集链路不再直查数据库。',
        ],
      },
      mockTitle: '设备管理平台 · 远程运维 / 设备接入',
      terminalHtml: [
        '<span class="cmd">$ reach device &lt;id&gt; --via n2n</span>',
        '<span class="ok">✓</span> 虚拟二层链路已建立 · 无需公网 IP / 开放端口',
        '<span class="ok">✓</span> WebSSH 会话建立 · 现场零上门',
        '<span class="dim">zero exposed ports · device-side initiated</span>',
      ],
      gatesHtml: [
        '<b>三网卡抽象</b> · 移动 / 联通 / 电信适配器可插拔',
        '<b>套餐订购</b> · 下单 → 微信支付 APIv3 支付回调 → 配额生效',
        '<b>配额校验</b> · 新增点位与消息落库两个强制点',
        '<b>同步减压</b> · 定时同步 + 本地缓存 / ES 检索',
      ],
      notes: [
        {
          title: '代表攻坚：ES 索引爆炸致服务假死',
          text: '现象：核心服务线程大面积阻塞、接口超时，清空积压后当日复发。\n定位：以 arthas thread -b 定位到 45 个业务线程排队等同一把写锁——单节点承载 997 个分片、缓冲文件积压 1.2G。\n处置：删除历史索引、队列设上限、接入 ILM 自动清理、长期数据下沉时序库，至今未复发。',
        },
        {
          title: '代表攻坚：缓存一致性缺陷导致越权',
          text: '现象：全链路日志没有任何报错，但用户账号出现越权。\n定位：先从用户操作日志确认操作链路闭环，再顺着日志链路定位到代码执行过程。\n根因：创建未配置权限的角色并绑定用户时会生成「用户与权限快照」，重新设置角色权限时未清理该快照，导致数据权限未配置、逻辑按全量放行，用户可见全部数据。\n处置：授权变更与角色绑定时统一触发用户与权限快照缓存清理。',
        },
        {
          title: '技术栈',
          text: '全链路「设备上行 → 事件总线 → 解析组装 → 配额校验 → 落库」，敏感信息加密、接口限流与失败重试。',
          tags: ['JetLinks Cloud', 'Spring Cloud', 'WebFlux · Reactor', 'Netty · R2DBC', 'PostgreSQL', 'Elasticsearch', 'Redis · Kafka', 'EMQX / MQTT', 'TDengine', 'N2N · WebSSH'],
        },
      ],
    },
  ],

  // DrWork 展示窗五个功能面板的文案(面板右侧的模拟界面在 index.html 里, 是纯展示装饰, 基本不用改)。
  showcase: {
    chat: {
      tab: '对话编排',
      title: '双模式会话，<br/>工具循环自己转。',
      desc: '对话与空间双模式共享同一套编排内核（AgentOrchestrator + Hook 扩展），工具按授权三态注入 —— 模型只能调用被授予的工具。',
      pointsHtml: [
        '<strong>响应式全链路：</strong>Mono/Flux + SSE，流式体验到底。',
        '<strong>工具三态授权：</strong>未授权工具对模型不可见，从源头收口。',
      ],
    },
    rag: {
      tab: '知识库 RAG',
      title: '混合检索 + 重排，<br/>答案有出处。',
      desc: '向量召回与关键词混合检索合并候选集，再经重排精排；每条结论都带来源引用，查得到、验得回、定位得到原文段落。',
      pointsHtml: [
        '<strong>pgvector 向量库：</strong>PostgreSQL 一库打通关系与向量。',
        '<strong>维度对齐纪律：</strong>曾踩「embedding 维度不匹配」，现启动即校验。',
      ],
    },
    flow: {
      tab: '工作流 DAG',
      title: '复杂任务，<br/>拆成一张图来跑。',
      desc: '多步骤任务编排为有向无环图：节点并行、依赖清晰、失败可定位到具体环节 —— 每一步的输入输出都留痕可回放。',
      pointsHtml: [
        '<strong>节点级状态：</strong>每个节点独立计时、独立重试策略。',
        '<strong>全程留痕：</strong>DAG 执行轨迹可回放，问题定位不靠猜。',
      ],
    },
    sandbox: {
      tab: '沙箱执行',
      title: '命令执行，<br/>七道闸逐层过。',
      desc: 'Agent 能调工具，但每条命令在沙箱零特权环境里执行：白名单、参数校验、逐条审批、超时与资源上限 —— 能力默认关闭，需要时一层层打开。',
      pointsHtml: [
        '<strong>默认关闭：</strong>执行能力编译期就位、运行期锁死。',
        '<strong>逐条审批：</strong>高风险命令必须人工确认后才放行。',
      ],
    },
    cost: {
      tab: '成本治理',
      title: 'Token 花在哪，<br/>账本一清二楚。',
      desc: '按会话、按模型、按任务拆分的成本账本：预算超限自动熔断，异常调用第一时间暴露 —— 几万次真实调用没有一笔糊涂账。',
      pointsHtml: [
        '<strong>预算熔断：</strong>超限即停，不等月账单。',
        '<strong>多维账本：</strong>会话 / 模型 / 任务三轴对账。',
      ],
    },
  },

  experience: [
    {
      time: '2025.03 — 至今',
      title: '深圳某物联网科技公司 · Java 开发工程师',
      summary: '基于 JetLinks Cloud 二次开发的物联网设备管理平台后端研发（深圳），覆盖设备接入、数据处理、远程运维与物联卡管理。',
      bullets: [
        '主导远程控制（WebSSH + N2N 虚拟网络）、运营商物联网卡管理、套餐订购、数据采集核心模块从设计到上线',
        '设计并实现业务解耦的通用支付组件，以统一渠道适配层封装微信支付、支付宝、云闪付，支撑数采套餐在线订购 / 续费与物联卡套餐充值',
        '独立负责官网、公众号等一些小项目'
      ],
    },
    {
      time: '2022.06 — 2025.03',
      title: '北京智奇科技有限公司 · Java 开发工程师',
      summary: '智能健身行业 SaaS 平台后端（长沙），服务门店运营与会员全链路业务。',
      bullets: [
        '覆盖会员、卡券、储值订单、课程预约、商城与场馆运营、在线微信 / 支付宝支付',
        '配套会员微信小程序与门店智能设备接入',
      ],
    },
    {
      time: '2021.07 — 2022.03',
      title: '深圳市赢时胜信息技术股份有限公司 · Java 开发实习生',
      summary: '银行估值系统与报表开发（长沙）。',
      bullets: ['完成估值取数与报表导出，熟悉净值计算、份额对账等金融业务场景'],
    },
  ],

  education: {
    school: '怀化学院',
    meta: '计算机科学与技术 · 本科 · 2018.09 - 2022.06',
    summary: '在读期间获国家级、省级及校级计算机竞赛奖项、奖学金与文体活动荣誉，证书原件均可在下方逐一点开查看。',
    honorsTitle: '获奖与证书',
    honorsMeta: 'Honors & Certificates · 点击任一条查看证书大图',
    // 获奖/证书分组（按 honors 排列顺序连续分组，列表内显示分组小标题）。
    // 同一赛事/活动的多个奖项合并成一条（certs 数组），点开后在查看器内左右切换该条目的几张证书。
    honorGroups: [
      { id: 'cs', label: '计算机相关', metric: '计算机类证书', en: 'CS · COMPETITIONS' },
      { id: 'other', label: '其他荣誉', metric: '其他证书', en: 'OTHER HONORS' },
    ],
    // 获奖/证书条目：title 只放赛事/荣誉名称（单行易扫读），meta 汇总该条目的奖项；
    // certs[] 中每一项对应一张证书（image 填 public/ 下相对路径，meta 写该张证书上的具体奖项）。
    honors: [
      // ---- 计算机相关：学科竞赛（国家级 / 省级） ----
      {
        group: 'cs', icon: 'trophy', color: 'blue', title: '中国大学生计算机设计大赛',
        meta: '全国三等奖 · 中南地区赛一 / 二 / 三等奖',
        certs: [
          { image: 'certificates/ccdc-14th-national-3rd.jpg', meta: '全国三等奖 · 2021 · 第14届 · 软件应用与开发' },
          { image: 'certificates/ccdc-14th-central-1st.jpg', meta: '中南地区赛一等奖 · 2021 · 第14届' },
          { image: 'certificates/ccdc-14th-central-2nd.jpg', meta: '中南地区赛二等奖 · 2021 · 第14届' },
          { image: 'certificates/ccdc-13th-central-3rd.jpg', meta: '中南地区赛三等奖 · 2020 · 第13届' },
        ],
      },
      {
        group: 'cs', icon: 'code', color: 'blue', title: '蓝桥杯全国软件和信息技术专业人才大赛',
        meta: '湖南赛区二等奖 ×2 · 2020、2021',
        certs: [
          { image: 'certificates/lanqiao-12th-hunan-java-b-2nd.jpg', meta: '湖南赛区二等奖 · 2021 · 第12届 · 软件开发大学 B 组' },
          { image: 'certificates/lanqiao-11th-hunan-java-b-2nd.jpg', meta: '湖南赛区二等奖 · 2020 · 第11届 · 软件开发大学 B 组' },
        ],
      },
      {
        group: 'cs', icon: 'code', color: 'violet', title: '湖南省大学生计算机程序设计竞赛',
        meta: '三等奖 · 2020 · 第16届 · “强智杯”应用开发类',
        certs: [{ image: 'certificates/hncp-16th-app-dev-3rd.jpg', meta: '三等奖 · 2020 · 第16届 · “强智杯”应用开发类' }],
      },
      {
        group: 'cs', icon: 'code', color: 'green', title: '传智杯全国大学生 IT 技能大赛',
        meta: '全国区域赛三等奖 · 2021 · 第3届 · 程序设计赛道 B 组',
        certs: [{ image: 'certificates/chuanzhibei-3rd-regional-3rd.jpg', meta: '全国区域赛三等奖 · 2021 · 第3届 · 程序设计赛道 B 组' }],
      },
      {
        group: 'cs', icon: 'code', color: 'green', title: '全国高等学校计算机能力挑战赛',
        meta: '华中区域三等奖 · 2020 · 程序设计赛（Java）',
        certs: [{ image: 'certificates/nc3cc-java-central-3rd.jpg', meta: '华中区域三等奖 · 2020 · 程序设计赛（Java）' }],
      },
      {
        group: 'cs', icon: 'code', color: 'blue', title: '团体程序设计天梯赛',
        meta: '全国总决赛成功参赛奖 · 2020',
        certs: [{ image: 'certificates/gplt-2020-final-participation.jpg', meta: '全国总决赛成功参赛奖 · 2020' }],
      },
      {
        group: 'cs', icon: 'code', color: 'blue', title: '怀化学院蓝桥杯校内选拔赛',
        meta: 'Java 组一等奖 · 2020',
        certs: [{ image: 'certificates/lanqiao-campus-selection-java-1st.jpg', meta: 'Java 组一等奖 · 2020' }],
      },
      // ---- 计算机相关：校内竞赛 ----
      {
        group: 'cs', icon: 'trophy', color: 'violet', title: '怀化学院大学生计算机设计大赛选拔赛',
        meta: '一等奖 · 2021 / 三等奖 · 2020',
        certs: [
          { image: 'certificates/hhtc-10th-design-selection-1st.jpg', meta: '一等奖 · 2021 · 第10届' },
          { image: 'certificates/hhtc-9th-design-selection-3rd.jpg', meta: '三等奖 · 2020 · 第9届' },
        ],
      },
      {
        group: 'cs', icon: 'code', color: 'violet', title: '怀化学院大学生计算机程序设计竞赛',
        meta: '三等奖 · 2019 · 第12届',
        certs: [{ image: 'certificates/hhtc-12th-programming-3rd.jpg', meta: '三等奖 · 2019 · 第12届' }],
      },
      // ---- 其他荣誉：奖学金 / 综合荣誉 / 文体活动 ----
      {
        group: 'other', icon: 'graduation-cap', color: 'blue', title: '国家励志奖学金 ×2',
        meta: '2018-2019、2020-2021 学年 · 1 张证书',
        certs: [{ image: 'certificates/national-endeavor-scholarship-2019.jpg', meta: '2018-2019 学年 · 2020-2021 学年证书图片暂缺' }],
      },
      {
        group: 'other', icon: 'graduation-cap', color: 'violet', title: '怀化学院三好学生 · 甲等奖学金',
        meta: '2019-2020 学年',
        certs: [{ image: 'certificates/school-first-class-scholarship-2020.jpg', meta: '2019-2020 学年' }],
      },
      {
        group: 'other', icon: 'star', color: 'green', title: '优秀共青团员',
        meta: '2018-2019 年度',
        certs: [{ image: 'certificates/outstanding-league-member-2019.jpg', meta: '2018-2019 年度' }],
      },
      {
        group: 'other', icon: 'heart', color: 'violet', title: '优秀演员',
        meta: '2018 · 建校 60 周年教学汇报演出',
        certs: [{ image: 'certificates/outstanding-actor-2018.jpg', meta: '2018 · 建校 60 周年教学汇报演出' }],
      },
      {
        group: 'other', icon: 'trophy', color: 'green', title: '怀化学院第十六届春季运动会',
        meta: '旱地龙舟一等奖 · 板鞋迎面接力三等奖 · 2019',
        certs: [
          { image: 'certificates/sports-meet-dragon-boat-1st-2019.jpg', meta: '旱地龙舟一等奖 · 2019' },
          { image: 'certificates/sports-meet-relay-3rd-2019.jpg', meta: '板鞋迎面接力三等奖 · 2019' },
        ],
      },
    ],
  },

  contactLead: '如果您的团队正在找 AI Agent 开发、AI 应用开发、全栈开发或 Java 后端开发方向的伙伴，欢迎通过邮箱或微信联系我；想先看看代码和项目，也可以直接去我的 GitHub。',
  contactNote: '电话不在页面公开，会在回复的简历附件中提供（站内下载为脱敏版）；微信可点击上方「微信」查看二维码添加。',

  thanks: {
    eyebrow: 'Thank you for reading',
    title: '谢谢您读到这里。',
    desc: '我知道您每天要看很多简历，时间很宝贵。愿意在这页多停留几分钟，对我来说已经是很好的鼓励。这里写的每个项目、每个数字，都是我真真切切做过的事。如果您手上有合适的机会，或者只是想聊聊技术，都欢迎直接发邮件，我看到了都会认真回，谢谢！',
  },
};
