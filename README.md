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
- **滚动叙事**：Hero 大字逐行升起、离场视差；「关于我」大字随滚动逐字点亮；
  时间线进度线随滚动绘制；关键数字滚动计数。
- **项目展示窗**：dcdr-agent 五个功能（对话 / RAG / 工作流 / 沙箱 / 成本）分段标签切换，
  每个面板含纯 CSS 模拟界面，支持键盘方向键与自动轮播（悬停暂停）。
- **图标**：Lucide 官方路径手工内联为 SVG 精灵（`<symbol id="i-…">`），全站统一 2px 笔触。

当前是**占位版**：所有个人信息都用 `【待填写：…】` 标记，替换完即可发布。

## 本地运行

```bash
cd resume-site
npm install
npm run dev        # 本地预览 http://localhost:5175
npm run build      # 生成 dist/（静态产物）
npm run preview    # 预览构建产物
```

## 填简历前必读

1. **全局搜索 `【`** 逐处替换：姓名、岗位、邮箱、电话、城市、GitHub、
   工作/教育经历等。邮箱有三处：Hero chip 的可见文字、chip 的 `data-email`
   属性（复制值）、联系章节 `#email-value` 的可见文字（底部按钮复制它）。
2. **头像**：把照片放进 `public/`（如 `avatar.jpg`），在 `index.html` 里把
   `.avatar-ring` 内的图标与文字换成 `<img src="avatar.jpg" alt="个人照片">`
   即可，圆形虚线框会自动变成照片（CSS 已备好 `.avatar-ring img` 规则）。
3. **设计令牌**：配色、圆角、字体、弹簧曲线全集中在 `src/style.css` 的 `:root`，
   改变量即换肤（tweakcn 式）。着色器在 `src/shader.js`，改颜色改其中的 `col +=`
   三行高光；画布强度可用 `data-gain` 微调。
4. **简历 PDF**：把正式 PDF 放到 `public/resume.pdf` 覆盖占位文件，
   页面上的「下载简历 PDF」按钮直接指向它。
5. **技能区块**目前按 dcdr-agent 的真实技术栈预填为示例，
   请按你自己的真实熟练度增删（删掉比留着不熟的更安全）。
6. **项目链接**：dcdr-agent 的 GitHub 链接是占位 URL，
   演示站链接指向本地 `localhost:5174`，上线前改成正式地址。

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
