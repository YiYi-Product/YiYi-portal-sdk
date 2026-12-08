# YiYi 自定义门户起始模板（`starter/`）

基于 Vite + React + TypeScript + Tailwind CSS 的官方自定义门户起始模板，用于快速构建 **100% 全量原生自绘、视觉风格完全统一（零 `iframe` 嵌入）** 的 YiYi Media 登录页与用户门户。

## 架构分层：无头协议层与可替换视觉层

- `src/sdk/client.ts` 与 `src/hooks/` — 基于 `@yiyi/portal-sdk` 封装的协议与安全层，负责 `portal_` 令牌隔离、轮询限频、幂等重试、安全导入校验与播放协议。**建议保留，不要改写为裸 `fetch()`。**
- `src/theme/tokens.css` — 全站 CSS 设计变量，修改此处即可一键统一切换全部页面（含原生网页播放器、追更求片、个人网盘 302、Apple TV、安全中心、活跃登录设备）的配色、圆角与背景。
- `src/pages/` — 包含 3 个认证页（`LoginPage`、`RegisterPage`、`ForgotPasswordPage`）、门户壳组件（`PortalShell`）以及 12 个原生自绘门户页面，可自由修改或彻底重写视觉样式：
  - `OverviewPage`（概览与签到/续期）
  - `PlayerPage`（原生网页播放器：HTML5 + `hls.js` + WebVTT 字幕 + 断点续播）
  - `SubscriptionsPage`（追更与求片订阅：TMDB 检索 + 片库缺集比对 + `.torrent` 种子投递）
  - `CloudDrivePage`（个人网盘 302：多驱动扫码/光鸭短信授权 + 目录树选择器）
  - `AppleTvPage`（Apple TV 线路配对与模块签发）
  - `ClientsPage`（客户端线路测速与安全一键导入）
  - `HistoryPage`（观影历史与收藏）
  - `TrafficPage`（流量配额与分线路统计）
  - `InvitationsPage`（邀请码与邀请树）
  - `AccountPage`（个人资料与媒体库偏好）
  - `SecurityPage`（Telegram 两步登录保护与绑定管理）
  - `SessionsPage`（活跃登录设备管理）

## 快速开始

> 环境要求：**Node.js >= 18**。由于 `starter/package.json` 通过 `"@yiyi/portal-sdk": "file:.."` 引用仓库根目录的编译产物，**首次启动前必须先在仓库根目录构建 SDK**。

### 1. 构建根目录 SDK 并离线 Mock 预览（无需真实后端）

```bash
# 在仓库根目录构建一次 @yiyi/portal-sdk
cd ..
npm ci && npm run build

# 回到 starter/ 安装依赖并启动离线 Mock 模式
cd starter
npm ci
npm run dev:mock
```

浏览器打开 `http://localhost:5175`，内置 4 个演示账号（密码填任意非空字符，如 `demo123`）：

- `demo` — 直接进入完整 12 模块用户门户（含 Mock 媒体库网页播放器、追更求片、115 个人网盘 302、Apple TV、安全中心与活跃设备；每日签到验证码 `7 + 8 = 15`）
- `tg2fa` — 演示 Telegram Bot 两步确认登录流（约 2 秒后自动模拟确认并通过 `redeem` 进入门户）
- `mfa` — 演示 TOTP 两步验证码校验（输入 `123456` 登录成功）
- `admin` — 演示 `ADMIN_USE_OFFICIAL_CONSOLE` 错误提示与前往 `/admin/` 的引导链接

### 2. 连接真实 YiYi 服务端联调

复制 `.env.example` 为 `.env.local`：

```bash
cp .env.example .env.local
```

按需二选一配置：

- **同源代理联调（推荐，免配 CORS）**：将 `VITE_YIYI_API_BASE=` 留空，设置 `VITE_YIYI_PROXY_TARGET=http://127.0.0.1:18080`（或远程 YiYi 站点地址）。
- **跨域直连联调（Mode A1）**：设置 `VITE_YIYI_API_BASE=https://你的YiYi域名`，并在 YiYi 管理后台「系统配置 → 自定义门户 → CORS 允许源」中添加 `http://localhost:5175`。

```bash
npm run dev
```

### 3. 构建站内静态托管包（`dist.zip`，用于 Mode B 上传）

```bash
VITE_YIYI_API_BASE="" npm run build:bundle
```

构建脚本会自动使用 `--base=./` 编译并校验产物合规性，生成的 `dist.zip` 可直接在 YiYi 后台「系统配置 → 自定义门户 → 内置静态包托管（Mode B）」中上传、预览与发布。

完整部署方式（Cloudflare Pages、Vercel、Caddy、Nginx、双域隔离、Telegram / Google OAuth、WebPlayer HTTPS 与 CORS 注意事项）请参阅 [`../docs/DEPLOYMENT_GUIDE.md`](../docs/DEPLOYMENT_GUIDE.md)。
