# Agent 开发守则 · resume-site

> 任何改动（改样式、加区块、改动效）动手前先读完本文。目标：所有新工作与既有
> 设计语言、动效系统、内容架构保持一致，不另起炉灶、不引新依赖、不凭感觉发挥。

## 1. 项目概览

- 个人简历官网，单页静态站。Vite 构建，**零运行时依赖**（不要引入任何 npm 运行时库、框架、图标库、动画库）。
- 本地命令：`npm run dev`（端口 5175）、`npm run build`、`npm run preview`。Node ≥ 18。
- 入口链：`index.html` → `<script type="module" src="/src/main.js">`；`main.js` 先 `renderContent()` 把数据渲染进骨架，再跑全部动效初始化。

## 2. 文件地图

| 文件 | 职责 | 改动纪律 |
|---|---|---|
| `src/content.js` | **简历内容的唯一编辑入口**（`RESUME` 对象） | 改文案/经历/项目只改这里 |
| `index.html` | 页面骨架、章节结构、图标精灵、纯 CSS 模拟界面（展示窗 mock）、首屏加载层 `#page-loader` 及其内联关键样式/兜底脚本 | 结构性改动才动；新文字区块优先给容器加 id 交给 content.js 渲染；加载层必须保持内联（不能等打包 CSS/JS） |
| `src/main.js` | 内容渲染 + 全部交互/动效（弹簧、滚动叙事、标签页、弹窗） | 见第 5–7 节规则 |
| `src/style.css` | 设计令牌（`:root`）+ 全部样式 | 换肤只改令牌；新样式必须进对应区块并补响应式/减动效/打印 |
| `src/shader.js` | WebGL 液态光影背景 | 只微调颜色/强度，不换实现路线 |
| `src/character/config.js` | **人物追踪/交互/气泡文案的唯一配置入口**（`LOOK_CONFIG` / `INTERACTION_CONFIG` / `CHARACTER_UI_CONFIG`） | 改方向环、回正、阻尼、气泡文字只改这里；`index.html` 里的 `#character-bubble` 只留空节点，禁止再写一份文案 |
| `public/avatar.jpg` | 头像照片 | 替换文件即可 |
| `public/wechat-qr.jpg` | 联系区「微信」入口弹窗展示的二维码（路径在 `profile.wechatQr`，弹窗文案在 `content.js` 的 `wechat`） | 只放裁掉昵称/地区/手机号的二维码本体（正方形带白边）；它是公开静态资源会被采集，换码直接覆盖此文件 |
| `public/character/` | 引导人物素材：`poster.jpg` 静帧 + `greet.bin` / `look.bin`（MP4 封装二进制） | 不在 HTML 写 `<video>` 或 `.mp4` 地址：`index.html` 只留 poster 静图，video 由 `src/character/index.js` 动态创建并通过 fetch→Blob 播放；素材换内容仍保持 `.bin` 命名；video/poster `pointer-events:none`（禁右键另存，前端无法绝对阻止抓包） |
| `public/resume.pdf` | 「简历下载」按钮指向的文件（文案在 `content.js` 的 `labels.downloadShort` / `labels.downloadResume`；点击先弹 `downloadTip` 去敏版提示） | 只放**脱敏版**（不含手机号）；带手机号的正式 PDF 作为邮件/聊天附件单独投递，不进 `public/`。当前为**真实去敏版 PDF**（4 页，导出自桌面 `石准-AI Agent开发-4.5年.docx`，无手机号、已清元数据；见第 10 节） |
| `scripts/visits.py` | 本机访问记录查看器（Python 标准库，只读宿主 Caddy JSON 访问日志，按时间/类型/IP/设备/来源输出表格与统计） | 日志在宿主机 `D:\program\app\resume-web\logs\access.log`（Caddy 写，10MB×5 轮转），由 `resume-web` 的 Caddyfile `log { output file ... }` + frp `transport.proxyProtocolVersion="v2"` 产生；**日志不进仓库、不进 `public/`/`dist/`、不对外提供**；过滤/展示规则只改此脚本 |
| `public/certificates/` | 证书图片（`content.js` 里 `honors[].certs[].image` 填相对路径），**只放编号部分打码、证件号全遮且去元数据的网页版**，原图不进仓库 | 见第 7 节证书查看器、第 10 节隐私要求 |

## 3. 内容编辑规则（最高优先）

- **改简历内容只改 `src/content.js`**，不要直接改 `index.html` 里的文字（骨架里的文字多为空占位，运行时由数据填充）。包括：个人信息、联系方式、经验数字、技能卡片、项目文案/链接、展示窗五面板文案、工作经历、教育荣誉、感谢弹窗文案。
- **手机号不进仓库与页面**：对外联系方式为 `profile.email` + GitHub / Gitee + 微信二维码（联系区「微信」按钮弹窗展示 `public/wechat-qr.jpg`，路径在 `profile.wechatQr`）；`content.js` 不设 `phone` / `phoneNote` 字段，`index.html` 不放电话 chip、电话卡片或 `i-phone` 图标，`style.css` 不保留电话样式。手机号只体现在对外投递的正式简历 PDF 附件里；不要以「临时显示」「点击显示」等理由把手机号加回来（细节见第 10 节与 README 隐私提醒）。
- 字段名带 `Html` 的（`pointsHtml`、`titleHtml`、`terminalHtml`、`valueHtml`）可写简单 HTML（`<strong>`、`<br/>`）；其余字段一律纯文本，渲染时转义，不要假设能写标签。
- **年龄**：唯一来源是 `content.js` 的 `profile.birthYear`（当前 2000）；`renderContent()` 按 `当前年份 − birthYear` 计算后插入 `hero.quickFacts` 的第 2 项（标签「年龄」，值 `N 岁<br/>YYYY 年生`），`#quick-facts` 为 2×2 网格（经验 / 年龄、学历 / 状态，≤480px 同样两列）。改年龄只改 `birthYear`，不要在 `index.html` 写死年龄或另起字段。
- 加工作经历往 `experience` 加一项；加技能往 `skills.cards` 加一项或给现有卡片 `tags` 加一行。
- 加项目：`projects` 数组加一项（标签、页码自动生成），并在 `index.html` 复制一份项目 02 的 `.project-slide` 骨架、把 `id` 改为 `project-<该项 id>`，非首个页加 `inert` + `aria-hidden="true"`。骨架内的 `.p-title/.p-meta/.p-links/.p-copy-*/.p-terminal/.p-gates/.p-note` 钩子不要改名。
- 结构性文案（章节眉题「关于我 · About」、大标题、Hero 标语「把 AI，做成真正能用的产品。」）写死在 `index.html`，属于设计文案，不要顺手改语气；确要改，单独确认再动。
- 展示窗右侧模拟界面（对话气泡、文档行、DAG、终端、成本柱）是纯 CSS 装饰、写死在 `index.html`，基本不改；要改演示内容优先改 `content.js` 的 `showcase` 文案。

## 4. 视觉规则

- 路线：**Apple 官网式黑白章节交替**：Hero（纯黑大片+光影）→ 关于我（亮白 `#fbfbfd`）→ 核心技能（灰 `#f5f5f7`）→ 项目经历（纯黑大片）→ 工作经历（亮白）→ 教育背景（灰）→ 联系我（黑色光影收尾）→ 页脚黑。不要新增彩色章节、不要改章节顺序（感谢弹窗在页脚之后弹出）。
- 令牌全在 `src/style.css` 的 `:root`，改配色/圆角/字体/曲线只改令牌，不要在组件样式里硬编码新颜色：
  - 亮色：`--bg:#fbfbfd`、`--bg-gray:#f5f5f7`、`--surface:#fff`、`--text-1:#1d1d1f`、`--text-2:#6e6e73`、`--text-3:#6f6f76`（小字，须满足 AA ≥4.5:1）、`--border:rgba(0,0,0,.10)`、`--link:#0066cc`
  - 暗色：`--dark-bg:#000`、`--dark-text-1:#f5f5f7`、`--dark-text-2:#a1a1a6`、`--dark-text-3:#86868b`、`--dark-border:rgba(255,255,255,.14)`、`--link-dark:#2997ff`
  - 交互：`--blue:#0071e3`、`--blue-hover:#0077ed`；圆角 `--radius-card:28px`、`--radius-inner:18px`；导航高 `--nav-h:48px`
  - 字体：系统字体栈（`-apple-system … PingFang SC … Microsoft YaHei`）；仅数字/代码/页码用 `--font-mono`（JetBrains Mono，本地 woff2）
- 排版纪律：容器 `max-width:1024px`、左右内边距 24px；章节纵向留白 128px（≤1068px 时 96px，≤734px 时 72px）；大标题 `.display` 为 `clamp(40px,6vw,72px)`、字距收紧（约 -0.028em），其中的 `<em>` 走灰渐变文字；眉题 `.eyebrow` 14px 大写字母间距 0.14em。按钮一律胶囊形（圆角 980px），主按钮 Apple 蓝、次按钮毛玻璃描边。
- 导航：48px 毛玻璃（`rgba(22,22,23,.8)` + saturate(180%) blur(20px)），滚动超过 8px 加阴影；当前章节由 IntersectionObserver 高亮（rootMargin `-38% 0px -52%`）。字号参照 DrWork 演示系统：品牌 15px/600、导航链接 14px（内边距 6px 13px）、下载按钮 14px；≤1068px 时链接内边距收窄为 6px 9px；**≤734px 不隐藏导航**，头部变两行（`--nav-h:88px`：顶行品牌 + 下载按钮 46px，第二行横向可滑的胶囊目录 42px，`.site-nav` `overflow-x:auto` + 隐藏滚动条 + 左右 `-24px` 出血），`initNav` 在当前章节切到视口外链接时横向平滑居中该链接（reduced-motion 时 `auto`）。
- 图片：只用真实照片（头像 `public/avatar.jpg`，圆形裁切、`object-position` 已按人脸调好）。不要生成图、不要用网络图、不要用 emoji 当图标。

## 5. 动效规则（核心，不要跑偏）

原则：原生实现、弹簧优先、快起慢收、克制。任何新动效必须同时考虑 `prefers-reduced-motion`（见第 8 节）。

- 曲线令牌只有两条：`--ease-out: cubic-bezier(0.22,1,0.36,1)`（快起慢收）、`--ease-spring: cubic-bezier(0.34,1.4,0.64,1)`（略微过冲的回弹）。位移/缩放类动效用弹簧曲线，淡入淡出可用 ease-out；不要发明新的 cubic-bezier 或用 linear 做入场。
- **首屏加载层**（`index.html` 的 `#page-loader` + `#boot-style` + 9s 内联兜底，`src/main.js` 末尾 `revealPage()`）：首帧只显示加载层（`html:not(.page-ready) body > *:not(#page-loader){visibility:hidden}`、`html` 锁滚动），`load` + `document.fonts.ready`（限时 1.4s）+ 最短展示 420ms 后加 `html.page-ready` 与 `html.app-ready`，派发 `page:ready`、调用 `initReveal()` 并淡出移除加载层。**入场动画必须等 `.page-ready`**：Hero 标题 `animation-play-state: paused` 到 `html.page-ready` 才运行；`initReveal()` 只在 `revealPage()` 里调用（不要在加载层期间先观察，否则入场在遮罩后空放）；引导人物 `greet` 的 `loadeddata` 等 `page:ready` 再 `startGreet()`。新增首屏关键资源若需参与等待，接进 `Promise.all([pageLoaded, fontsReady, ...])`；不要删掉内联兜底与 `:not(.app-ready)` 可见性回溯规则（脚本加载失败时仍能露出静态内容）。
- 滚动入场 `.reveal`：初始 `opacity:0; translateY(30px)`，进入视口（IntersectionObserver，threshold 0.10、rootMargin 底部 -6%）加 `.in` 后过渡 900ms ease-out，延迟用 CSS 变量 `--rd`；入场结束 JS 加 `.settled` 摘掉 transition，让倾斜弹簧接管 `transform`——**不要改这套交接逻辑**，否则卡片 transform 会打架。
- 弹簧物理在 `main.js`：磁吸按钮（刚度 0.16、阻尼 0.72、上限 14px）、3D 倾斜卡片（perspective 900px、刚度 0.11、阻尼 0.80，角度由 `data-tilt` 给）均走 `springLoop` 的速度+阻尼回弹并带轻微过冲停稳；只对 `pointer:fine` 且非 reduced-motion 启用。聚光灯用 `--mx/--my` 变量驱动 `.spot-card::before/::after`，新卡片要聚光就加 `spot-card` 类（暗底加 `spot-dark`）。
- 数字计数：`data-count`/`data-suffix`，1600ms easeOutQuart，千分位格式；文案逐字点亮（`.scrub-text .w`，文案上沿越过视口 82% 开始、45% 时全亮）；时间线进度线 `scaleY` 随滚动绘制；Hero 内容离场视差（下移 90px + 轻微缩放淡出，**仅在 Hero 高度 ≤ 1.15×视口时启用**——≤1068px 堆叠布局里人物与档案卡（头像）也在 `hero-inner` 内，整块淡出会把人物/照片蒙出一层白雾，此布局下必须清空内联 transform/opacity），均由 `initScrollFx` 的 rAF 节流主循环驱动，不要再另起一个 scroll 监听做同类事。
- 液态光影（`src/shader.js`）：零依赖 WebGL 域扭曲 FBM，鼠标牵引光流，离屏自动暂停、DPR 上限；两处画布 `[data-fluid]`，Hero `data-gain="1"`、联系区 `0.85`；WebGL 不可用时隐藏画布由 CSS 渐变兜底；reduced-motion 只渲染一帧。改颜色只改着色器里 `col +=` 的高光行。
- 光标层：无形状氛围光（慢速光晕 + 点击涟漪 + `data-cursor` 上下文标签），原生光标保留且是全站统一的 Apple 蓝箭头（CSS data-URI，热点 5,2）；**禁止** `cursor:none` 或 JS 替换光标的玩法。仅精细指针设备启用。
- 跑马灯、Hero 逐行升起、滚动提示等 CSS 关键帧动画保持原样，不要叠加新的无限循环动效。

## 6. 交互组件规则

- **展示窗标签**（DrWork 五个功能）：`initTabs()` 的选择器必须限定 `.showcase-zone [role="tab"]`，滑块指示层用弹簧（520ms）；6 秒自动轮播，悬停/聚焦/页面隐藏时暂停；键盘左右键循环、Home/End 到首尾。新增 `role="tab"` 的组件必须在自己的 init 里限定作用域，**绝不能**用全局 `[role="tab"]` 查询（两个标签组会互相干扰，这是改过的坑）。
- **多项目横向切换**：`initProjects()`，轨道 flex 横滑 `translateX(-index*100%)`，过渡 680ms `--ease-spring`；标签在 `.project-tabs` 上（roving tabindex，键盘左右键循环），左右箭头到头禁用，计数 `01 / 02` 与进度线 `scaleX` 同步；触摸横滑用 **touch 事件**（Chrome/Safari 原生滚动会先发 `pointercancel`，别再改回 pointerup 判定）：`touchstart` 记录单指起点，`touchmove`（passive:false）在横向意图明确时 `preventDefault()`，`touchend` 水平位移 ≥56px 且横向为主才切换；纵向手势交还页面原生滚动。起点落在 `.segmented`（展示窗标签条，原生横向滚动区）内直接忽略，不抢它的横滑。非当前页必须 `inert` + `aria-hidden`（滑出可视区后不得能 Tab 到）。打印时轨道取消 transform、所有项目纵向展开。
- **弹窗统一契约**（感谢窗、下载提示窗、微信二维码弹窗、证书查看器共用）：打开时锁定滚动（`body.thanks-locked` / `body.download-locked` / `body.wechat-locked` / `body.cert-locked`）、焦点移入可操作项/关闭按钮、Esc 关闭、点背景关闭、Tab 焦点陷阱、关闭后焦点回触发元素；**每个关闭触发器必须挂对应的 `data-thanks-close` / `data-download-close` / `data-wechat-close` / `data-cert-close`**，处理逻辑只认这个属性做委托（× 按钮漏挂属性导致点击无效，是已踩过的坑）；有关闭动画的弹窗关闭走 260ms 淡出类（`.closing`），reduced-motion 时立即关闭。下载提示窗（`#download-overlay` + `initDownloadTip`）额外拦截全站 `a[href$="resume.pdf"][download]`，确认后才创建临时链接触发下载。**矮屏/横屏自适配**：`.thanks-card` 与 `.cert-card` 均设 `max-height: calc(100vh - 48px)` / `calc(100dvh - 48px)` + `overflow-y:auto` + `overscroll-behavior:contain`（微信弹窗同样），横屏手机（如 568×320）或 320×480 小屏上内容在卡片内滚动、底部按钮可达；不要改回 `overflow:hidden`。
- **微信二维码弹窗**：首屏胶囊里的微信 chip 与联系区 `.wechat-trigger`（均为 `[data-wechat-open]`，`aria-haspopup="dialog"`、`aria-controls="wechat-overlay"`；首屏微信 chip 是 `.chip-link > button`，与 GitHub / Gitee 胶囊同款蓝描边悬停反色）点击调用 `initWechatModal`（在 `initThanksModal` 之后、`initDownloadTip` 之前初始化，自动收集全部 `[data-wechat-open]`）；弹窗 `#wechat-overlay` 复用 `.thanks-overlay` / `.thanks-card` 结构与动画，加 `.wechat-overlay` / `.wechat-card` 修饰；图片 `[data-wechat-qr]` 的 `src/alt` 由 `renderContent()` 从 `profile.wechatQr` / `profile.wechatQrAlt` 写入，文案走 `wechat.*` 字段；关闭走 `[data-wechat-close]` 属性委托（× / 底部关闭 / 背景），Esc 关闭，关闭后焦点回到触发的微信入口。二维码图片「点击才加载」靠 `loading="lazy"`，别改回内联 base64 或写死路径。
- **感谢弹窗触发**：页脚进入视口（threshold 0.2）且已真实滚动（`scrollY > 0.5*innerHeight`）后延迟 `THANKS_DELAY = 1200ms` 弹出（`initThanksModal` 顶部常量，可按体感微调；无 IntersectionObserver 的滚动兜底分支同样延迟），本次加载只弹一次。任何「读到终点」类弹窗都要带滚动守卫 + 一次性标记，防止大视口开页即弹或反复骚扰。
- **邮箱联系入口**：`profile.email` 是唯一数据源。Hero 邮箱 chip（第一行：城市 / 邮箱；第二行：GitHub / Gitee / 微信）、联系区邮箱地址、下载提示窗地址与联系区「写邮件」按钮都带 `data-mailto`，`renderContent()` 统一设为 `mailto:` 地址。**文本类入口（`[data-mailto]:not(.btn)`）点击不直接打开客户端**，而是 `preventDefault()` 后把 `#mail-menu`（`.mail-menu`，`role="menu"`）定位到触发元素附近并聚焦首项：两项依次是「写邮件」（`#mail-menu-compose`，点击才走 `mailto:`，`#mail-toast` 提示可改写邮件为复制）与「复制邮箱」（`#mail-menu-copy`，写剪贴板并提示地址）；菜单支持 Esc 关闭并回焦点、Tab 关闭回触发元素、上下方向键循环、点外部/滚动/缩放关闭，`aria-haspopup/aria-expanded/aria-controls` 同步。联系区显式「写邮件」`a.btn` 直接走 mailto、「复制邮箱」按钮走 `writeClipboard()`。**写入剪贴板统一走 `main.js` 的 `writeClipboard(text)`**：安全上下文（HTTPS / localhost）用 `navigator.clipboard.writeText`，HTTP 非安全上下文（公网 `IP:端口` 直连）走临时 textarea + `document.execCommand('copy')` 同步回退（必须在点击事件内同步执行）并恢复原焦点/选区；不要在组件里直接调 `navigator.clipboard`（HTTP 下它是 `undefined`，会报「复制失败」）。不要在 HTML 里写死邮箱文本、`data-email` 或单独维护 `mailto:` 地址。
- **证书查看器**：数据在 `content.js` 的 `education.honors[]`，每项 `{group, icon, color, title, meta, certs:[{image, meta}]}`；同赛事多奖项合并为一条、`certs` 放该条目的多张证书（兼容旧单张 `image` 字段）。卡片标题+汇总副标题，点开查看器在**当前条目的 certs 内**循环切换（`n / 总数`），单张时隐藏 `.cert-controls`；加载失败/无图回退详情占位。分组由 `education.honorGroups`（`id/label/metric/en`）控制，列表是两列紧凑网格，组标题带条目数与证书张数。**滑动切换**：`.cert-card` 上 pointerdown/move/up（触屏横滑 + 鼠标拖拽）切证书：忽略起点在 `button` 上的按下，单张条目不接管；先判方向（`|dx| > |dy|*1.2` 才算横向，纵向直接放弃把滚动留给卡片内滚），`|dx| ≥ 48px` 才切换；`.cert-card` 设 `touch-action: pan-y`，证书 `img` `draggable="false"` + `-webkit-user-drag:none`；按钮与 ←/→ 方向键保留。**滑动动效**：`render(i, dir)` 第二参数 `dir`（1 下一张从右滑入 / -1 上一张从左滑入 / 0 初始不播），新内容套 `.cert-media.slide-next` 或 `.slide-prev`（子元素 `certSlideInNext/Prev` 340ms `--ease-out`，`both` 填充）；拖拽中横向时 JS 把 `#cert-media` 按 `dx*0.38` 限幅 ±72px 跟手位移、透明度最低 0.72、内联 `transition:none`，松手未达阈值清掉内联值由 `.cert-media` 自身 `transition: transform 260ms, opacity 200ms` 弹回；达到阈值先瞬清偏移再 `render(certIndex + dir, dir)`。所有按钮/方向键/拖拽切换都必须传方向；`prefers-reduced-motion` 下不加方向类且不做拖拽位移（`.cert-media > *` 已进 reduce 动画屏蔽名单）。

## 7. 图标规则

- 全站图标是 Lucide 路径手工内联的 SVG 精灵（`index.html` 头部 `<symbol id="i-…">`，2px 笔触），用法固定为 `<svg class="icon"><use href="#i-名称"/></svg>`；新增图标按 Lucide 官方路径加一个 symbol，不要引入图标字体/图片/emoji。
- `.icon` 已设 `pointer-events:none`，新渲染的图标不要去掉。
- 图标方块 `.icon-tile` 的居中布局是**基座规则**（`display:flex` 居中），尺寸由各卡片分别定义（高亮卡 48px、技能卡 44px、教育卡 48px、联系卡 42px）。新增卡片类型只要套 `.icon-tile + 颜色类（blue/violet/green/orange/teal/pink）` 并给尺寸，不要把居中只写在某个父级下（技能卡图标贴边角的坑就是这么来的）。

## 8. 无障碍与减动效

- 全局 `:focus-visible` 蓝色描边不得移除；保留跳过链接；标签页遵循 roving tabindex 模式；弹窗必须有 `role="dialog"`、`aria-modal`、`aria-labelledby`。
- `prefers-reduced-motion`：JS 侧 `REDUCED` 为真时关掉磁吸/倾斜/光标层/自动轮播/Hero 视差，入场与计数直接到终值；CSS 侧 `@media (reduce)` 已把动画/过渡降为近零——**新增任何动画都必须同时加入该媒体查询的屏蔽名单**，或确保走 `transition` 被全局规则覆盖。

## 9. 响应式与打印

- 断点只有三档（Apple 语言）：1068px / 734px / 480px，不要新增断点。≤734px 头部两行（顶行品牌 + 下载按钮，第二行横向滚动导航）、单列网格；标签条横向可滚但隐藏滚动条。`--nav-h` 在 ≤734px 变为 88px，章节 `scroll-margin-top` 与 Hero 顶部留白自动跟随。
- 打印（Ctrl+P）：白底、隐藏导航/页脚/按钮/光标层/两个弹窗/项目切换控件，所有项目纵向展开、展示窗全部面板展开、mock 与 mini-code 隐藏。新增浮层/控件必须加入 `@media print` 的隐藏名单。

## 10. 已知占位与待办（不要当成已完成）

- `public/resume.pdf` **已替换为真实去敏版 PDF**（4 页，由用户桌面 `石准-AI Agent开发-4.5年.docx` 经 Word 导出；正文无手机号、无在职公司全称与产品站域名，元数据仅有 Word Creator/Producer，无 Author/Title/自定义属性）。源 docx 更新后需重新导出覆盖 `public/resume.pdf` 并 `npm run build` 同步 `dist/`；**导出前先清空 docx 属性，不要把作者/公司等元数据带进 PDF**，导出后核对无手机号、在职公司全称、产品站域名等敏感文本；带手机号的正式 PDF 不放这里，作为邮件 / 聊天 / 招聘平台附件单独投递。站内四处下载按钮（导航 / Hero / 联系区 / 感谢弹窗）文案统一为「简历下载」（`labels.downloadShort` 与 `labels.downloadResume`），由 `initDownloadTip` 拦截点击并弹出 `#download-overlay` 提示：说明站内下载为去敏版，完整版可发邮件至公开邮箱获取；用户点「继续下载去敏版」确认后才真正触发下载，点「发邮件获取完整版」走带主题的 mailto。提示文案在 `content.js` 的 `downloadTip`，不要删掉拦截逻辑让按钮直接下载。下载文件名由 `content.js` 的 `downloadTip.fileName`（当前 `石准-AI Agent开发-4.5年.pdf`）指定，`startDownload()` 里赋给临时 `<a>` 的 `download`；改下载后文件名只改这个字段。**坑**：`startDownload()` 创建的临时 `<a href="resume.pdf" download>` 也会命中文档级拦截选择器，若不加 `data-download-direct`（`dataset.downloadDirect`）标记并在监听器里放行，临时链接触发的 click 会被 `preventDefault()` 吃掉，表现就是点「继续下载去敏版」毫无反应。
- DrWork「项目演示站」链接在 `content.js` 对应 `links` 的 `href`（当前指向公网静态入口）。公司内部项目（物联网平台）不做公开演示：当前在职公司统一写「深圳某物联网科技公司」，项目不放产品站链接，只保留「内部项目 · 代码不公开」禁用态，不要伪造演示链接，也不要把公司全称、产品站域名写回页面或简历文件。
- **证书图片已补齐**（2026-12-18）：20 张证书合并为 `education.honors` 14 条（计算机相关 9 条 / 14 张，其他荣誉 5 条 / 6 张），图片在 `public/certificates/*.jpg`（已转正、裁掉截图边框、压到长边 1600 的网页版）。站内证书必须用**打码版**：证书编号只遮中段保留首尾（如 `2021******0963`），两张蓝桥杯上的「证件号码」（身份证号）整段全遮；打码为像素级不可逆覆盖，并清除 EXIF/GPS。未打码原图只留在 `E:/图片`，不得进入 `public/` 或 git。以后新增证书照同样先打码、去元数据、转正再放进来。
- **手机号不公开**：页面与仓库里都不存放手机号（`src/content.js` 无 `phone` 字段、`index.html` 无电话条目/图标），对外联系方式为邮箱、GitHub、Gitee 与微信二维码（`public/wechat-qr.jpg`，仅二维码本体）；联系区下载按钮下方保留 `contactNote` 小字提示「电话不在页面公开，会在回复的简历附件中提供（站内下载为脱敏版）；微信可点击上方「微信」查看二维码添加」，不要删掉或改写成带号码的文案；**不要**把手机号加回 `content.js`、`index.html` 或 `public/` 下任何文件（截图、文档也不要有）。
- **微信二维码是公开资源**：`public/wechat-qr.jpg` 会被爬虫/截图/转发长期留存，因此只保留裁剪后的二维码本体（不带昵称、地区、备注文字、手机号/微信号文字）；换码时用新二维码覆盖该文件（正方形、带白边静区、约 560～700px），并在微信里重置旧二维码使其失效。
- 邮箱已公开；身份证号等更敏感信息一律不进仓库。**手机号可以且应当体现在正式简历 PDF 里**，以邮件附件 / 聊天附件 / 招聘平台附件单独投递；但带手机号的 PDF 不要提交进公开仓库的 `public/`（会随站点公网可下载），`public/resume.pdf` 只放脱敏版。脱敏版必须真正删除号码文本（不是遮盖图层）并清理 PDF 元数据；站内下载是公开 URL，邮件附件是定向发送，两者不要混用。
- git 历史：本地 `master` 已于 2026-12-17 用 `git filter-branch` 重写，旧提交里的手机号统一替换为 `***`；2026-12-27 再次重写，把历史中的在职公司全称、产品站域名、旧版含公司信息的 PDF / 首页截图全部替换为脱敏版，并已强推 Gitee 与 GitHub（镜像 workflow 已改为 `--force` 推送）。本地备份分支与 `.workbuddy/backup/` bundle 已删除并 `git gc --prune=now`；不要在后续提交中把手机号或公司信息写回。

## 11. 改动顺序与验证清单

渲染顺序是硬约束：`renderContent()` 必须在所有查询 DOM 的初始化（磁吸、倾斜、计数、逐字点亮、标签页、项目切换、时间线）之前执行——新组件若依赖数据渲染的节点，放进现有 init 链并保证在 `renderContent()` 之后。

每次改完至少验证：
1. `npm run build` 通过；`npm run dev` 后浏览器控制台零报错。
2. 首屏：头像、姓名、联系 chips、档案卡数字正常；技能卡图标在方块正中。
3. 项目经历：切换到第二个项目再切回，计数/箭头禁用态正确；展示窗五个标签可切换、自动轮播正常。
4. 滑到底：感谢弹窗出现（× / 背景 / Esc 都能关，关掉后不再弹）；点一条获奖：证书查看器打开、能切换、× 能关。
5. 首屏胶囊：点第二行的「微信 二维码」打开二维码弹窗，Esc / 背景 / × / 底部关闭都能关且焦点回到该胶囊；联系区点「微信 · 查看二维码」同样打开弹窗，关闭后滚动解锁、焦点回到「微信」按钮。
6. 首屏加载：弱网/清缓存刷新时先只看到 `#page-loader`（无未套样式的骨架），就绪后淡出并正常播放入场动画与人物招呼；证书查看器点下一张/上一张有方向滑入动画，拖拽跟手、小位移弹回。
5. 改动涉及样式时，顺带看一眼 ≤734px 的移动布局和打印预览（Ctrl+P）。

## 12. 一句话总结

内容进 `content.js`，样式进令牌和既有区块，动效用既有两条曲线和弹簧体系，结构沿用黑白章节与既有组件；不确定时，先看相邻区块现有写法照着做，不要发明第二套做法。
