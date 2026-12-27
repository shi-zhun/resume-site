# 个人简历官网（resume-site）

个人简历的静态单页站：独立仓库，与作品仓库（DrWork）分开，
用户信息不会进作品仓库的历史。Vite 构建，除了 Vite 本身零运行时依赖；
产物是纯静态文件，可部署到任意静态托管。

设计走 Apple 官网路线：黑白章节交替（`#fbfbfd` 亮白 / 纯黑大片 / `#f5f5f7` 灰）、
大字紧排版、48px 毛玻璃导航（手机端头部变两行：品牌+下载、横向可滑的目录胶囊）。动效为原生实现（无框架）：

- **首屏加载层**：`index.html` 内联 `#page-loader` 与关键样式（不依赖外部 CSS，首帧即可显示），
  在样式 / 字体 / 首屏静帧 / 脚本就绪前只显示加载层，不闪出未套样式的骨架；`src/main.js` 等
  `load` + `document.fonts.ready`（最短展示 420ms，9s 兜底）后给 `<html>` 加 `.page-ready`，
  加载层淡出同时才播放入场动画（标题逐行升起、`.reveal` 卡片入场），引导人物也等这一刻才开口招呼。
  无脚本时 `noscript` 隐藏加载层并直接展示静态内容。

- **首屏影棚背景**：`scripts/build-character.py` 在切素材时把人物背景重打光为亮白影棚
  （近似 `#fbfafc`，与全站 `#fbfbfd` 亮白主题同族）：拟合平滑底图后按色度/明暗分离人物，
  背景替换成白色影棚渐变，人物像素保持原样、边缘用颜色投影做软 alpha；再从成片解码帧生成
  `public/character/studio-plate.png` 与外扩晕图 `public/character/studio-halo.jpg`，
  人物舞台与首页 `.hero` 共用同一套白色背景，边缘无缝、无矩形色块（首屏不叠 WebGL 液态光影）。
- **液态光影**（`src/shader.js`）：零依赖 WebGL 域扭曲 FBM 着色器，用于联系章节深色背景，
  鼠标牵引光流，离屏自动暂停；WebGL 不可用时自动回落到 CSS 渐变。
- **弹簧物理**（`src/main.js`）：磁吸按钮、3D 倾斜 + 聚光灯卡片，
  均为「速度 + 阻尼」弹簧回弹；`prefers-reduced-motion` 时全部降级为静态。
  光标层为无形状氛围光（慢速光晕 + 点击涟漪 + 上下文标签），不替代原生光标。
- **内容数据驱动**：全站简历内容（个人信息、技能、项目、工作/教育经历、联系方式、
  感谢弹窗文案）都集中在 `src/content.js` 的 `RESUME` 对象里，`index.html` 只剩页面
  骨架与纯 CSS 模拟界面，`src/main.js` 启动时先渲染数据再跑动效。改简历只需改这一个文件。
- **滚动叙事**：Hero 大字逐行升起、离场视差；「关于我」大字随滚动逐字点亮；
  时间线进度线随滚动绘制；关键数字滚动计数。
- **引导人物**（`src/character/` + `public/character/`）：Hero **右栏**的卡通小男孩，**视频解码方案**。
  HTML 里只放 `poster.jpg` 静帧，`<video>` 元素由 `index.js` 动态创建；两段素材以 `.bin` 二进制
  存放在 `public/character/`，由脚本 `fetch` 取回后生成 Blob URL 播放 —— 页面源码与静态资源里
  都没有 `<video>` 标签或 `.mp4` 地址，下载器/静态扫描不会把它识别为视频，右键也没有「视频另存为」
  （前端播放无法阻止抓包/录屏，这里只做地址与形态隐藏，不是 DRM）。
  代码按四层拆分：`config.js`（用户配置）、`pose-map.js`（纯函数：角度 → 目标帧）、
  `scrubber.js`（播放头控制：待机/限速追踪/回到待机）、`index.js`（DOM 状态机与生命周期），
  `debug.js` 仅在 `?debug=1` 时动态加载。
  两段素材由同一条 Milo 一镜到底原片（`.workbuddy/milo-raw.mp4`，720×1280 / 24fps / 15.04s，含音频）
  经 `scripts/build-character.py` 一次切出：`greet.bin`（7.04s，源帧 0..168）与 `look.bin`
  （8.33s，源帧 161..360；均为 MP4 封装，ffmpeg 用 `-f mp4` 输出，页面按 Blob 播放），
  用同一套构图裁切/缩放到 560×996（人物头顶/鞋底对齐旧素材的 76/939，
  人物居中），去音轨；随后做背景重打光（灰影棚 → 亮白影棚，人物本体不动；鞋/地面用干净轮廓蒙版，
  地面阴影沿用原素材的自然阴影形态按亮度比例映射到白底），`poster.jpg` 取中心帧。
  - `greet.bin`（7.04s）：挥手 → 指向左侧 → 指向下方 → 收手站定，到正面中心停留结束；
  - `look.bin`（8.33s）：开头 0–0.6s 是**唯一**的正面中心站定（待机/回正落点），之后连续环视一圈：
    左上→中上→右上→右中→右下→中下→左下→左中→左上，首尾在同一张「左上」上相接。
  新素材只有一张正面、方向环首尾连续，不再需要接缝/多张正面互换，之前的接缝闪跳问题从素材层消失。
  指针相对头部的位置化成极坐标：角度按屏幕真实角度算（横纵同一比例，0° 正右、逆时针为正）。
  引擎配置集中在 `src/character/config.js`，共三块：`LOOK_CONFIG.keys` + `LOOK_CONFIG.ring`（方向环）+
  `front / rests / idle`（唯一正面）+ `INTERACTION_CONFIG`（指针/待机/阻尼）+ `CHARACTER_UI_CONFIG.bubble`
  （气泡文案与 `pointAt` 切换时机）：
  - keys 角度按 360° 环绕归一；相邻帧之间沿 `ring` 区间（0.8333–8.3333s）的**较短方向**线性插值；
    `ring` 之外的片头正面/待机段不参与角度插值，跨环时在「左上」首尾之间衔接；
    当前关键帧：`0° 3.083s / 45° 2.25s / 90° 1.625s / 135° 7.292s / 180° 6.25s / 225° 5.5s /
    270° 4.875s / 315° 4.208s`（均为 look 素材局部时间）；
  - `rests: [0.2083]` 只有一张正面帧：指针静止/离开/进死区时沿素材直线回正到它（倒放刚才的环视），
    `returnRate: 12` 比追踪的 `baseRate: 5.5` 略快，最远方向约 0.5～0.6s 回到正面，不绕环、不换脸；
  - 同角度写两行关键帧仍保留为「接缝（断点）」能力（配 `seamHold` 回差与 `seamFade` 叠化），
    仅以后素材有断点时才会用到；新素材无接缝，跨任意区间都直接沿环追踪，不误进接缝中转；
  - 招呼视频播放倍速由 `INTERACTION_CONFIG.greetRate` 控制（默认 `1` 原速；`1.25` 快 25%、`0.75` 慢 25%，
    限制在 0.25～4 之间），`?debug=1` 里也能实时调；
  - 追踪角度经过 `INTERACTION_CONFIG.smooth`（默认 0.16s 时间常数的指数阻尼）平滑，带惯性/延迟，
    不直接跟手；追踪/回正速度放慢后动作更柔和、视频逐帧 seek 更少，减少卡顿感；0 = 关闭阻尼；
  - 起步/恢复追踪都从当前画面限速过渡，不瞬间硬跳目标帧；从正面/待机起步沿时间轴直线进入方向环（不绕环回绕）；
    指针快速穿过中心死区（停留 < `INTERACTION_CONFIG.deadHold`，默认 140ms）只短暂停住、不触发回正，
    停留超时或进入后静止才回正面；
  - 距离不参与取帧，只决定死区。指针静止 2.3s（`INTERACTION_CONFIG.idleDelay`）后回正进入待机循环
    （`LOOK_CONFIG.idle` 区间 0.1667–0.375s 原生播放、rAF 内检查循环）；点人物重播招呼。
  **调试**：首页 URL 加 `?debug=1` —— 以头部为圆心画出角度扇区、关键帧点、橙色接缝线、当前区间与死区圈，
  HUD 显示 phase/角度/目标帧/播放头；可直接改全局参数、`rests`、关键帧表（增删行，改角度/秒数/速度），
  立即重算；支持「复制配置」「重置」。该模块单独打包，正常访问不加载。
  视频编码时 4 帧一个关键帧，seek 够快；`look.bin` 按需取回（招呼开始后 500ms 才开始 fetch，
  不阻塞首屏），`prefers-reduced-motion` 只留 poster 静帧、完全不请求两段素材。
  离屏（`IntersectionObserver` 判定离开首屏）时人物视频暂停并冻结当前帧，不追踪也不回正；
  回到首屏后指针未移动则继续保持该帧，移动指针即从当前画面直接恢复追踪；待机循环离屏仅暂停、回屏续播。
  指针移出页面窗口（`pointerleave`）时同样冻结在当前方向画面，不回正也不进待机（待机循环继续），
  指针回到页面移动后从当前画面直接恢复追踪。
- **阅读终点感谢弹窗**（`index.html` 的 `.thanks-overlay` + `src/main.js` 的
  `initThanksModal`）：滚到页脚才以弹簧动画弹出致谢窗，含「简历下载」入口；
  Esc / 点背景 / 按钮关闭，本次浏览只弹一次，`prefers-reduced-motion` 时无动画。
- **项目展示窗**：DrWork 五个功能（对话 / RAG / 工作流 / 沙箱 / 成本）分段标签切换，
  每个面板含纯 CSS 模拟界面，支持键盘方向键与自动轮播（悬停暂停）。
- **多项目横向切换**：项目经历顶部有项目标签、左右箭头、页码计数（01 / 02…）与进度线，
  内容以横滑轨道整屏切换（触摸可左右滑，键盘方向键在标签上可用），当前页之外的项目页
  以 `inert` 移出焦点与无障碍树，打印时全部纵向展开。项目标签与页码由数据自动生成，
  新增项目时在 `src/content.js` 的 `projects` 数组加一项，并复制一份 `.project-slide`
  骨架（改 `id` 为 `project-<id>`）。
- **图标**：Lucide 官方路径手工内联为 SVG 精灵（`<symbol id="i-…">`），全站统一 2px 笔触。

个人信息已按正式简历填充（石准 · AI Agent 开发 / AI 应用开发 / 全栈开发 / Java 后端开发 · 4.5 年经验）；
手机号不公开（页面与仓库均不存放，见「隐私提醒」），联系方式为邮箱、GitHub / Gitee 与微信二维码
（首屏胶囊与联系区均有「微信」入口，点击弹窗展示 `public/wechat-qr.jpg`，二维码图不含手机号）。
后续修改直接改 `src/content.js` 对应字段即可。

## 本地运行

```bash
cd resume-site
npm install
npm run dev        # 本地预览 http://localhost:5175
npm run build      # 生成 dist/（静态产物）
npm run preview    # 预览构建产物
```

## 访问记录（自己看）

站点不接第三方统计、不放公开计数器、不写 Cookie；访问记录由**你自己机器上的 Caddy** 记在本地日志里，
只在本机，网页上看不到、也不对外提供。

- **记录在哪**：宿主机 `D:\program\app\resume-web\logs\access.log`（JSON 行，Caddy 访问日志，
  10MB 自动轮转最多保留 5 份；日志目录挂进 `resume-web` 容器的 `/var/log/caddy`）。
- **真实访客 IP**：公网入口是 frp TCP 隧道，Caddy 本来只能看到 frpc 容器内网 IP；`frpc.toml` 的
  `resume-site-tcp` 已加 `transport.proxyProtocolVersion = "v2"`，`resume-web` 的 Caddyfile
  `servers :8080 → listener_wrappers → proxy_protocol`（`allow 172.20.0.0/16`）解析 PROXY 头，
  日志里的 `remote_ip` 就是访客真实公网 IP。改这两处要同步，否则连接对不上。
- **看记录**（只读、离线，不联网）：

  ```bash
  python scripts/visits.py                 # 最近 7 天：页面访问 + 关键动作 + 概览统计
  python scripts/visits.py --days 1        # 只看今天
  python scripts/visits.py --all --limit 0 # 全部记录
  python scripts/visits.py --all-requests  # 连图片/脚本/404 一起看
  python scripts/visits.py --include-bots  # 把爬虫/脚本/服务商探活也算进来
  python scripts/visits.py --json          # 输出 JSON 方便自己再加工
  python scripts/visits.py --log PATH      # 指定其它日志路径（或环境变量 RESUME_VISIT_LOG）
  ```

  默认按「打开页面 / 下载简历 / 查看微信二维码 / 查看证书」提炼；资源请求、404、常见爬虫/脚本
  （`curl`、`python-requests`、`HeadlessChrome` 等）、服务商探活（`frps-monitor-probe`、
  `http-keyword-daemon`）与内网/本机请求不计入顶部统计。表格里能看到时间、类型、IP、设备
  （桌面/手机/平板/机器人）、环境（系统 · 浏览器）与来源（Referer 域名，空为直接访问）。
- **别外传**：访问日志含访客 IP，属于个人信息，只留本机；不要提交进仓库、不要放进 `public/`
  或 `dist/`、不要上传到任何地方。清空记录：先 `docker stop resume-web`，删除
  `D:\program\app\resume-web\logs\` 下的 `access*.log`，再 `docker start resume-web`
  （别在容器运行时原地截断日志，写入偏移会留下空洞）。
- 这套记录依赖本机自托管（Caddy + frp）；以后若改部署到 GitHub Pages / 对象存储等纯静态托管，
  就没有服务端日志了。

## 改内容（不用动页面结构）

1. **只改 `src/content.js`**：姓名、联系方式、技能、项目、工作/教育经历等全在
   `RESUME` 对象里。加工作经历往 `experience` 数组加一项，加技能往 `skills.cards`
   加一项或给现有卡片 `tags` 加一行；字段名带 `Html` 的可以写简单 HTML。
   邮箱只在 `profile.email` 写一次（Hero 邮箱入口、联系区地址、下载提示窗地址与
   「写邮件」按钮都走 `data-mailto` / 同一字段，HTML 里不写死邮箱文本）。点文本邮箱
   不会直接打开邮件客户端，而是弹出 `#mail-menu` 选项浮层：选「写邮件」才走 `mailto:`
   并轻提示可改用复制，选「复制邮箱」写入剪贴板并提示地址；联系区另有显式的
   「写邮件」「复制邮箱」两个按钮。公网是 HTTP（`IP:端口`）属于非安全上下文，
   `navigator.clipboard` 不存在，复制统一走 `main.js` 的 `writeClipboard()`：
   HTTPS / localhost 用 Clipboard API，HTTP 自动回退临时 textarea + `execCommand('copy')`
   （在点击事件内同步执行），复制成功提示「邮箱已复制：地址」/ 按钮变「已复制 ✓」。
   Hero 胶囊分两行：第一行 城市 / 邮箱，
   第二行 GitHub / Gitee / 微信（点击弹二维码，与联系区「微信」按钮共用同一弹窗）。
   **手机号不写入此文件**（无 `phone` / `phoneNote` 字段），联系方式为邮箱、GitHub、Gitee
   与微信二维码，详见下方「隐私提醒」。出生年份写在 `profile.birthYear`（当前 `2000`），
   档案速览卡的「年龄」由 `renderContent()` 按「当前年份 − 出生年份」自动生成并插在「经验」
   之后（卡片为 2×2 网格：经验 / 年龄、学历 / 状态），改年龄只改这个字段。
   **微信二维码**：首屏胶囊的「微信」与联系区「微信」按钮统一挂 `data-wechat-open`，点击后弹出
   `#wechat-overlay` 展示二维码（弹窗文案在 `content.js` 的 `wechat`，图片路径在
   `profile.wechatQr`，替代文本在 `profile.wechatQrAlt`）。
   图片 `public/wechat-qr.jpg` 由微信「我的二维码」截图裁成正方形（只保留二维码本体 + 白边，
   去掉了昵称/地区与上下文字，560×560、去元数据）；换码时替换该文件即可，二维码本身不含手机号，
   但它是公开静态资源、会被爬虫采集，详见「隐私提醒」。
2. **头像**：已使用 `public/avatar.jpg`（正式简历证件照，圆形裁切），更换照片时
   直接替换该文件即可。
3. **设计令牌**：配色、圆角、字体、弹簧曲线全集中在 `src/style.css` 的 `:root`，
   改变量即换肤（tweakcn 式）。着色器在 `src/shader.js`，改颜色改其中的 `col +=`
   三行高光；画布强度可用 `data-gain` 微调。
4. **简历 PDF**：`public/resume.pdf` 只放**脱敏版**（不含手机号；当前已是真实 PDF，来自桌面 `石准-AI Agent开发-4.5年.docx` 的 Word 导出，4 页），
   页面上的「简历下载」按钮指向它（按钮文案通过 `labels.downloadShort` /
   `labels.downloadResume` 数据驱动，统一为「简历下载」）。点击任意下载入口时由
   `initDownloadTip` 先弹出提示（文案在 `content.js` 的 `downloadTip`）：说明站内下载为
   去敏版，完整版可发邮件至公开邮箱获取，用户确认后才真正开始下载。
   **带手机号的正式 PDF 不进 `public/`**，
   只作为邮件附件、聊天附件或招聘平台附件单独投递——手机号就体现在这个附件里。
5. **技能区块**在 `src/content.js` 的 `skills.cards`（后端 / AI 应用 / 中间件与存储 /
   工程化 / 工具），增删请按真实熟练度调整（删掉比留着不熟的更安全）。
   展示窗右侧的模拟界面（对话、文档行、DAG、终端、成本柱）是纯 CSS 装饰，写死在
   `index.html` 里，基本不用改；改文案改 `content.js` 的 `showcase`。
6. **项目链接**：DrWork 的 GitHub 链接为真实地址，演示站链接指向本地
   `localhost:5174`，上线前改成正式地址；第二个项目（物联网设备管理平台）为
   公司内部项目，代码不公开，只保留「内部项目 · 代码不公开」禁用态。
7. **作品演示用跳转入口**：就是项目页头的主按钮（`content.js` 里对应项目的
   `links`），演示站部署到公网后把 `href` 换成正式 URL 即可，不需要传视频；
   如果想放演示截图，也可以把截图当图片放进 `public/` 后在条目里加图（需改结构）。
   公司内部项目没有公开演示，保持「代码不公开 + 产品站链接」即可。
8. **证书图片用站内查看器**：证书照片已放进 `public/certificates/`（20 张，文件名见
   `content.js` 的 `education.honors[].certs[].image`）。同一赛事/活动的多个奖项合并成一条
   （如计算机设计大赛 4 张、蓝桥杯 2 张），共 14 条；点开后在查看器内左右切换这条的几张
   证书（按钮 / 方向键 / 触屏横滑或鼠标拖拽），只有一张时不显示切换条；无图时显示详情面板。
   切换带方向滑动动效：新证书按方向滑入（340ms），拖拽时画面跟手位移并略微变淡、松手不足阈值弹回。
   **放上去的必须是打码版**：证书编号只遮中段、保留首尾便于核验，蓝桥杯证书上的
   「证件号码」整段全遮；已清除 EXIF/GPS 并转正、压到长边 1600。未打码原图只留在本地
   `E:/图片`，不要放进 `public/` 或提交进 git；新增证书照也按「先打码、去元数据、转正」
   再替换/补充。

## 隐私提醒

- **手机号不公开**：页面与仓库里都不存放手机号——`src/content.js` 没有 `phone` 字段，
  `index.html` 没有电话条目与图标，`src/style.css` 也没有对应样式。对外联系方式为邮箱、
  GitHub、Gitee 与微信二维码（仅二维码本体，不含手机号）；需要电话沟通时请对方先发邮件或
  加微信，再私下提供。不要为了「方便」把手机号加回 `content.js`、`index.html` 或 `public/`
  下任何文件（截图、文档也不要有）。
- **微信二维码是公开入口**：`public/wechat-qr.jpg` 是公开静态文件，会被爬虫、截图和转发
  长期留存，任何人扫了都能发起好友申请，因此只放裁掉昵称/地区后的二维码本体、不放手机号
  或微信号文字；建议微信隐私设置里关闭「允许陌生人查看十条朋友圈」、把添加方式收敛为
  二维码、新朋友权限设为「仅聊天」，必要时在微信「我的二维码」中重置二维码使旧码失效。
  换码时同步覆盖 `public/wechat-qr.jpg`（保持正方形、长边约 560～700px、带白边静区）。
- **手机号放在投递的简历附件里**：完整手机号推荐只体现在正式简历 PDF 中，通过邮件附件、
  聊天附件或招聘平台附件单独发给对方；对方收到简历后自然能看到电话，公开网页上和公开
  仓库里都不出现。邮件正文也可以顺带写一句「电话见附件简历」。页面联系区下载按钮下方
  有一行小字提示（`content.js` 的 `contactNote`）：「电话不在页面公开，会在回复的简历
  附件中提供（站内下载为脱敏版）；微信可点击上方「微信」查看二维码添加」，让招聘方知道
  该去哪里拿电话。
- **带手机号的简历 PDF 不进公开仓库**：`public/` 下的文件会被原样部署、公网可下载。
  `public/resume.pdf` 只放脱敏版（不含手机号、身份证号等），不要提交
  带手机号的正式 PDF 进 git。脱敏版要**真的删掉号码文本**（不是盖黑块——底层文字仍可
  复制/搜索），并清理 PDF 元数据里的作者、电话、公司等信息后再放上去。
- **邮件附件 ≠ 公开下载**：站内「简历下载」指向的是固定公开 URL，谁都能下、也会被
  爬虫和快照收录，所以只能放脱敏版；带手机号的正式 PDF 只在回复邮件时作为附件发给
  具体的人（定向披露，不被索引），但仍可能被对方转发，所以身份证号、银行卡等不要写进去。
- **git 历史已重写（2026-12-17）**：旧提交里曾写进手机号，本地 `master` 已用
  `git filter-branch` 把所有提交中的号码替换为 `***`，`git log master` 历史中已无手机号。
  备份分支 `backup/pre-phone-scrub-20261217` 与
  `.workbuddy/backup/resume-site-before-phone-scrub-20261217.bundle` 仍保留旧历史（含手机号），
  **只作本地备份，不要推送、不要放进 `public/`**；确认无误后删除备份分支与 bundle，并执行
  `git reflog expire --expire=now --all && git gc --prune=now` 彻底清掉旧对象。
- **远端仓库仍需手动更新**：Gitee 的 `master` 仍指向重写前的旧提交，需要在本地执行
  `git push --force origin master`（或删除仓库后重新推送干净历史）；Gitee 可能缓存旧对象，
  必要时联系平台支持清理。已公开过的历史无法保证被彻底回收，号码泄露风险按已暴露处理。
- 根目录 `.gitignore` 已忽略 `.env*`，不要把密钥写进简历站；若将来确实需要本机临时
  显示手机号，用未入库的 `.env.local` 注入并在构建时写入，但公开页面上一旦出现即视为公开。
- 身份证号等更敏感信息一律不进仓库、不进截图、不进 PDF 的公开副本。

## GitHub 同步（Gitee → GitHub 单向镜像，参考 DrWork）

Gitee 是唯一源头，GitHub 只做只读镜像，不要直接在 GitHub 上改代码（会被下一次同步覆盖）。

- **自动同步**：`.github/workflows/sync-from-gitee.yml` 每天 UTC 0 点（北京时间早 8 点）
  拉取 `https://gitee.com/shi-zhun/resume-site.git` 的 `master` 与 tags 推到本仓库；
  也可在 GitHub Actions 页签手动 Run workflow。需先在 GitHub 建好仓库
  `shi-zhun/resume-site`（或改 workflow 里的 `GITEE_REPO` / 目标仓库）。
- **本机手动同步**：`python scripts/sync-github.py`。默认从 `origin`（Gitee）拉取 `master`
  与 tags，推到 `https://github.com/shi-zhun/resume-site.git`；认证优先读取环境变量
  `GITHUB_TOKEN`，其次读取仓库根目录 `.env` 里的 `GITHUB_TOKEN`（`.env` 已被 gitignore，
  token 只在内存中临时注入 git 子进程，不写入 git 配置、不打印），都没有时回落本机 git 凭据。
  `--dry-run` 只打印命令，`--branch` / `--github-url` / `--no-tags` 可调，`--force`
  仅首次重写 GitHub 历史时使用。
- 只同步 `master` 与 tags。**不要推送 `backup/pre-phone-scrub-20261217` 分支**（含重写前的
  旧手机号历史），也不要用 `git push --all` / `--mirror`；脚本与 workflow 都只推指定分支。

## 部署（上线时二选一）

- **GitHub Pages**：建名为 `<用户名>.github.io` 的仓库，推代码后在
  Settings → Pages 选分支部署即可得到 `https://<用户名>.github.io/`；
  或用 Actions 从 `dist/` 发布。`vite.config.js` 已设 `base: './'`，
  子路径部署也能打开。
- **任意静态托管**：`npm run build` 后把 `dist/` 交给 Nginx / 对象存储 /
  Cloudflare Pages 等即可。

## 打印

页面带打印样式：浏览器里 Ctrl+P 会隐藏导航和按钮、转白底，
方便招聘方打印或另存 PDF（比占位 PDF 更适合正式投递前过渡）。
