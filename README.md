# 个人简历官网

Apple 风黑白章节的静态单页简历站，Vite 构建，除 Vite 外零运行时依赖，构建产物可部署到任意静态托管。

## 演示

![首页](docs/screenshots/home.jpg)

| 项目展示 | 联系我 |
| :---: | :---: |
| ![项目展示](docs/screenshots/projects.jpg) | ![联系我](docs/screenshots/contact.jpg) |

<p align="center">
  <img src="docs/screenshots/mobile.jpg" width="260" alt="移动端">
</p>

## 特性

- 黑白章节 + 毛玻璃导航，桌面 / 移动端自适应
- 首屏引导人物：指针跟随、环视、挥手招呼（视频解码 + Blob 播放）
- 原生弹簧动效、WebGL 液态光影，支持 `prefers-reduced-motion` 降级
- 内容数据驱动：改简历只需改 `src/content.js`
- 项目展示窗、多项目横向切换、证书查看器
- 不接第三方统计、不写 Cookie，访问日志只留本机

## 本地运行

```bash
npm install
npm run dev        # 本地预览 http://localhost:5175
npm run build      # 生成 dist/
npm run preview    # 预览构建产物
```

## 修改内容

| 想改什么 | 改哪里 |
| --- | --- |
| 简历内容（个人信息、技能、项目、经历等） | `src/content.js` 的 `RESUME` |
| 头像 | 替换 `public/avatar.jpg` |
| 微信二维码 | 替换 `public/wechat-qr.jpg`（正方形、带白边） |
| 简历 PDF | 替换 `public/resume.pdf`（仅脱敏版） |
| 配色 / 字体 / 圆角等主题 | `src/style.css` 的 `:root` |
| 引导人物参数 | `src/character/config.js`（`?debug=1` 可调） |
| 证书图片 | `public/certificates/` + `content.js` 的 `education.honors` |

更详细的架构与实现说明见 [agent.md](agent.md)。

## 访问记录（可选）

站点不接统计、不写 Cookie。若使用自托管 Caddy + frp，访问日志在
`D:\program\app\resume-web\logs\access.log`，用 `scripts/visits.py` 在本机查看：

```bash
python scripts/visits.py --days 1    # 只看今天；不带参数为最近 7 天
python scripts/visits.py --help      # 更多选项
```

日志含访客 IP，只留本机，请勿提交或上传。

## 隐私注意

- 页面与仓库不存放手机号，对外联系方式为邮箱、GitHub / Gitee 与微信二维码
- 当前在职公司统一写「深圳某物联网科技公司」，公司项目不放产品站链接，截图与 PDF 同步脱敏
- 页面不展示党派 / 政治身份等个人信息，简历 PDF 与截图同步移除
- `public/resume.pdf` 只放脱敏版（删除号码文本并清理元数据），带手机号的正式版只作邮件附件定向投递
- 证书图片需先打码（编号遮中段、证件号全遮）并去除 EXIF，再放入 `public/certificates/`
- `.env*` 已被 gitignore，不要把 token 等密钥写进仓库
- 本地备份分支 `backup/pre-phone-scrub-20261217` 与 `.workbuddy/backup/*.bundle` 含旧手机号历史，只留本地，不要推送

## 同步与部署

- Gitee 是唯一源头，GitHub 只做只读镜像：推送到 Gitee 后由 Actions 每天北京时间 8:00 自动同步 `master` 和 tags，不要直接在 GitHub 上改代码
- 本地手动同步：`python scripts/sync-github.py`（token 放 `.env` 的 `GITHUB_TOKEN`）
- 部署：`npm run build` 后把 `dist/` 交给 Nginx、对象存储或 GitHub Pages 等任意静态托管即可（`vite.config.js` 已设 `base: './'`，支持子路径）
- 打印：浏览器 Ctrl+P 自动隐藏导航和按钮，输出白底版
