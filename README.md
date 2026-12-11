# 个人简历官网（resume-site）

个人简历的静态单页站：独立仓库，与作品仓库（dcdr-agent）分开，
用户信息不会进作品仓库的历史。Vite 构建，除了 Vite 本身零依赖；
产物是纯静态文件，可部署到任意静态托管。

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
   工作/教育经历等。邮箱有两处（Hero 的 chip 和页面底部按钮逻辑），
   chip 的实际复制值在 `data-email` 属性上，两处都要改。
2. **头像**：把照片放进 `public/`（如 `avatar.jpg`），再把 `index.html`
   里 `.avatar-placeholder` 整块换成 `<img>`。
3. **简历 PDF**：把正式 PDF 放到 `public/resume.pdf` 覆盖占位文件，
   页面上的「下载简历 PDF」按钮直接指向它。
4. **技能区块**目前按 dcdr-agent 的真实技术栈预填为示例，
   请按你自己的真实熟练度增删（删掉比留着不熟的更安全）。
5. **项目链接**：dcdr-agent 卡片里的 GitHub 链接是占位 URL，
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
