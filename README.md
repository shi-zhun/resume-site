# 个人简历官网（resume-site）

个人简历的静态单页站：独立仓库，与作品仓库（dcdr-agent）分开，
用户信息不会进作品仓库的历史。Vite 构建，除了 Vite 本身零运行时依赖；
产物是纯静态文件，可部署到任意静态托管。

设计走 Apple 官网路线：黑白章节交替（`#fbfbfd` 亮白 / 纯黑大片 / `#f5f5f7` 灰）、
大字紧排版、48px 毛玻璃导航。动效为原生实现（无框架）：

- **液态光影**（`src/shader.js`）：零依赖 WebGL 域扭曲 FBM 着色器，Hero 与联系章节背景，
  鼠标牵引光流，离屏自动暂停；WebGL 不可用时自动回落到 CSS 渐变。
- **弹簧物理**（`src/main.js`）：磁吸按钮、3D 倾斜 + 聚光灯卡片，
  均为「速度 + 阻尼」弹簧回弹；`prefers-reduced-motion` 时全部降级为静态。
  光标层为无形状氛围光（慢速光晕 + 点击涟漪 + 上下文标签），不替代原生光标。
- **内容数据驱动**：全站简历内容（个人信息、技能、项目、工作/教育经历、联系方式、
  感谢弹窗文案）都集中在 `src/content.js` 的 `RESUME` 对象里，`index.html` 只剩页面
  骨架与纯 CSS 模拟界面，`src/main.js` 启动时先渲染数据再跑动效。改简历只需改这一个文件。
- **滚动叙事**：Hero 大字逐行升起、离场视差；「关于我」大字随滚动逐字点亮；
  时间线进度线随滚动绘制；关键数字滚动计数。
- **阅读终点感谢弹窗**（`index.html` 的 `.thanks-overlay` + `src/main.js` 的
  `initThanksModal`）：滚到页脚才以弹簧动画弹出致谢窗，含下载简历入口；
  Esc / 点背景 / 按钮关闭，本次浏览只弹一次，`prefers-reduced-motion` 时无动画。
- **项目展示窗**：dcdr-agent 五个功能（对话 / RAG / 工作流 / 沙箱 / 成本）分段标签切换，
  每个面板含纯 CSS 模拟界面，支持键盘方向键与自动轮播（悬停暂停）。
- **多项目横向切换**：项目经历顶部有项目标签、左右箭头、页码计数（01 / 02…）与进度线，
  内容以横滑轨道整屏切换（触摸可左右滑，键盘方向键在标签上可用），当前页之外的项目页
  以 `inert` 移出焦点与无障碍树，打印时全部纵向展开。项目标签与页码由数据自动生成，
  新增项目时在 `src/content.js` 的 `projects` 数组加一项，并复制一份 `.project-slide`
  骨架（改 `id` 为 `project-<id>`）。
- **图标**：Lucide 官方路径手工内联为 SVG 精灵（`<symbol id="i-…">`），全站统一 2px 笔触。

个人信息已按正式简历填充（石准 · Java 后端 / AI 应用开发 · 4.5 年经验）；
后续修改直接改 `index.html` 对应区块即可。

## 本地运行

```bash
cd resume-site
npm install
npm run dev        # 本地预览 http://localhost:5175
npm run build      # 生成 dist/（静态产物）
npm run preview    # 预览构建产物
```

## 改内容（不用动页面结构）

1. **只改 `src/content.js`**：姓名、联系方式、技能、项目、工作/教育经历等全在
   `RESUME` 对象里。加工作经历往 `experience` 数组加一项，加技能往 `skills.cards`
   加一项或给现有卡片 `tags` 加一行；字段名带 `Html` 的可以写简单 HTML。
   邮箱只在 `profile.email` 写一次（Hero chip、复制值、联系章节三处自动同步）。
2. **头像**：已使用 `public/avatar.jpg`（正式简历证件照，圆形裁切），更换照片时
   直接替换该文件即可。
3. **设计令牌**：配色、圆角、字体、弹簧曲线全集中在 `src/style.css` 的 `:root`，
   改变量即换肤（tweakcn 式）。着色器在 `src/shader.js`，改颜色改其中的 `col +=`
   三行高光；画布强度可用 `data-gain` 微调。
4. **简历 PDF**：把正式 PDF 放到 `public/resume.pdf` 覆盖占位文件，
   页面上的「下载简历 PDF」按钮直接指向它。
5. **技能区块**在 `src/content.js` 的 `skills.cards`（后端 / AI 应用 / 中间件与存储 /
   工程化 / 工具），增删请按真实熟练度调整（删掉比留着不熟的更安全）。
   展示窗右侧的模拟界面（对话、文档行、DAG、终端、成本柱）是纯 CSS 装饰，写死在
   `index.html` 里，基本不用改；改文案改 `content.js` 的 `showcase`。
6. **项目链接**：dcdr-agent 的 GitHub 链接为真实地址，演示站链接指向本地
   `localhost:5174`，上线前改成正式地址；第二个项目（物联网设备管理平台）为
   公司内部项目，代码不公开，只保留「内部项目 · 代码不公开」禁用态。
7. **作品演示用跳转入口**：就是项目页头的主按钮（`content.js` 里对应项目的
   `links`），演示站部署到公网后把 `href` 换成正式 URL 即可，不需要传视频；
   如果想放演示截图，也可以把截图当图片放进 `public/` 后在条目里加图（需改结构）。
   公司内部项目没有公开演示，保持「代码不公开 + 产品站链接」即可。
8. **证书图片用站内查看器**：把证书照片放进 `public/certificates/`，在
   `content.js` 的 `education.honors[].image` 填路径（如
   `certificates/scholarship.jpg`）。教育背景里的每条获奖都是一个可点开的入口：
   有图看大图、没图看详情面板，支持左右切换（按钮 / 方向键）。

## 隐私提醒

- 本仓库如果将来公开，确认里面没有不想公开的个人信息（手机号尤其）。
- 根目录 `.gitignore` 已忽略 `.env*`，不要把密钥写进简历站。
- 正式简历 PDF 里如含身份证号等敏感信息，不要放进公开仓库的 `public/`，
  改为只在本地构建时放入、或托管时单独上传。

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
