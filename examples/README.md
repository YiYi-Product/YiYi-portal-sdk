# YiYi 自定义门户官方示例主题集（`examples/`）

本目录提供 **4 套视觉与交互风格迥异、完整接入 `@yiyi/portal-sdk`、100% 原生自绘（零 `iframe` 嵌入）、严格符合 Mode B CSP 规范** 的开源示例主题，并附带开箱即用的预编译静态托管包（`bundles/*.zip`）。每套主题均已覆盖登录（密码 / 2FA / MFA / Google / Telegram / MiniApp）、注册、找回密码、门户概览、每日签到、续期与积分兑换、客户端测速与密码校验一键导入、媒体库可见性与排序、观影历史、收藏、流量配额、邀请，以及**按各主题视觉风格全量自绘的 6 大重型模块**：原生网页播放器（HTML5 + `hls.js` + WebVTT 字幕 + 断点续播）、追更与求片订阅（含 `.torrent` 种子解析投递）、个人网盘 302（多驱动扫码/光鸭短信授权 + 目录选择器）、Apple TV 线路配对、安全中心与活跃登录设备管理。

---

## 一、四套示例主题对比

| 主题名称 | 视觉风格 | 核心交互亮点 | 源码目录 | 预编译静态包（直接上传） | 压缩包体积 | SHA-256 |
|---|---|---|---|---|---|---|
| **Cinema Noir（暗黑影院风）** | 曜石黑 `#07080c` + 影院深红 `#e50914` + 奖项流金 `#f5c518` | 登录页全屏动态热门海报墙 + 滑动 3 态切换；无侧边栏顶部影院导航栏、全屏 Hero 续播焦点卡、横向滚动观影与典藏海报条、暗黑影院风全量原生 6 模块 | [`cinema-noir/`](./cinema-noir/) | [`bundles/cinema-noir.zip`](./bundles/cinema-noir.zip) | 303.1 KiB | `baecb03c1ad8ae9ac1d0a3af355faf550848e005f74d5e17bdca39204519bfd8` |
| **Minimal Bento（极简 Bento 亮暗双色风）** | 瑞士画廊极简白 `#f6f7f9` + 电光钴蓝 `#2563eb`（支持手动一键切换亮/暗双色并持久化） | 50/50 杂志风分栏登录；非对称 Bento 网格（SVG 环形有效期/流量仪表盘、内联气泡签到）、底部悬浮 macOS Dock、**`⌘K` / `Ctrl+K` 全局命令面板**、亮暗双色联动原生 6 模块 | [`minimal-bento/`](./minimal-bento/) | [`bundles/minimal-bento.zip`](./bundles/minimal-bento.zip) | 308.1 KiB | `1e86866df4edc323ba95258ff77587407b8bf4ac71f4c0cd54596711867e7156` |
| **Cyber Terminal（极客终端 HUD 风）** | 荧光终端黑 `#04090d` + 霓虹矩阵绿 `#00ff9c` + 电光青 `#00e5ff` + 扫描线网格 | 登录页终端自检启动序列与 CLI 表单；内置**可交互命令行**（`status` / `checkin` / `clients` / `ping` / `history` / `traffic` / `invite` / `account` / `open <module>` / `help` / `logout`）、编号战术标签、**ASCII 信号强度延迟条**与霓虹直角 HUD 风格原生 6 模块 | [`cyber-terminal/`](./cyber-terminal/) | [`bundles/cyber-terminal.zip`](./bundles/cyber-terminal.zip) | 298.7 KiB | `eaa944663185242f96eb367a7174db83ea529366c76287158888c4e5729bc307` |
| **Sakura Pastel（二次元柔光樱花风）** | 奶油樱花渐变 `#fff9fb` → `#fdf2f8` → `#eef2ff` + 樱花粉 `#ec4899` + 紫藤 `#8b5cf6` | 登录页时段问候语 + 迷你热门海报条 + 柔和悬浮光晕；顶部胶囊导航、**游戏化签到盖章日历**（连续天数 + 彩纸动效）、侧滑快速接入抽屉、柔光樱花粉紫圆角原生 6 模块 | [`sakura-pastel/`](./sakura-pastel/) | [`bundles/sakura-pastel.zip`](./bundles/sakura-pastel.zip) | 306.8 KiB | `adb35f4380dfe1b2a76e44e2a4ad0db1f5aae2f89c8934837ab04a88d269e642` |

> 完整校验文件位于 [`bundles/SHA256SUMS.txt`](./bundles/SHA256SUMS.txt)，可在 `examples/bundles/` 目录下执行 `shasum -a 256 -c SHA256SUMS.txt` 一键核验。

---

## 二、零代码直接体验（3 步上线）

无需安装 Node.js、无需额外服务器，直接把 `.zip` 上传到 YiYi 后台即可生效：

1. **下载预编译 `.zip` 包**：从上方表格（或 [GitHub Releases](https://github.com/YiYi-Product/YiYi-portal-sdk/releases)）下载任意一套主题包，例如 `cinema-noir.zip`。
2. **上传并在线预览**：
   - 登录 YiYi 官方管理后台 `/admin/#/system?group=customPortal`（建议先收藏 `/admin/` 与应急恢复地址 `/?official=1`）。
   - 切换至 **内置静态包托管（Mode B）**，上传刚下载的 `.zip` 文件（状态为 `STAGED`，不影响线上访问）。
   - 点击该版本行的 **「预览」**，在新标签页实测登录页与页面展示效果。
3. **发布或随时一键回滚**：
   - 确认无误后点击 **「发布」**（双域部署建议填写 `adminOnlyHost`；单域部署按提示确认同源受信任代码模式）。
   - 如需切换回官方默认界面或上一套主题，随时点击 **「回滚」** 或切换为「官方默认」即可；任意时刻访问 `/?official=1` 可直接绕过自定义门户进入官方登录页。

---

## 三、二次开发与重新打包

如果想基于任意一套示例主题修改配色、文案、背景或新增页面模块（环境要求：**Node.js >= 18**）：

```bash
# 1. 在仓库根目录构建一次 @yiyi/portal-sdk（必须先执行，示例主题通过本地路径引用根 dist/）
npm ci && npm run build

# 2. 进入目标主题目录（以 cinema-noir 为例）
cd examples/cinema-noir
npm ci

# 3. 离线 Mock 模式本地预览（内置 demo / tg2fa / mfa / admin 四个演示账号，无需真实 YiYi 后端）
#    默认本地端口：cinema-noir / minimal-bento 为 5176，cyber-terminal / sakura-pastel 为 5177
npm run dev:mock

# 4. 或复制 .env.example 为 .env.local 连接真实 YiYi 站点联调
cp .env.example .env.local
npm run dev

# 5. 修改完成后校验并重新打包输出到 ../../examples/bundles/<theme>.zip
npm run typecheck
npm run build:bundle
```

> 所有示例主题均内置严格的 `scripts/build-bundle.mjs` 打包校验（要求相对路径 `--base=./`、根目录 `index.html`、无外部 Google Fonts、无内联脚本、无 Service Worker、无符号链接或 `.env` 文件、单包 ≤ 15 MiB）。详细部署与第三方登录（Telegram / Google OAuth / WebPlayer）配置请参阅 [`../docs/DEPLOYMENT_GUIDE.md`](../docs/DEPLOYMENT_GUIDE.md)。
