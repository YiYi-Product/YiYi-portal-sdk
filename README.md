# YiYi Portal SDK（`@yiyi/portal-sdk`）

YiYi Media 官方自定义门户前端开发套件：**零运行时依赖 TypeScript SDK** + **18 个无头 React Hooks** + **4 套即下即用的全量自绘官方示例主题包（`examples/`）** + **可运行起始模板（`starter/`）** + **OpenAPI 3.1 接口规范（`docs/`）**，适用于 YiYi Media 全部版本（单机版 `STANDALONE` 与分布式版 `DISTRIBUTED`）。

## 架构与能力一览

自定义门户采用 **100% 无头（Headless）全量原生自绘架构**，零 `iframe` 嵌入割裂感，全站从登录页到网页播放器均保持 100% 统一视觉风格：

- **基础门户与运营自服务**：登录页（密码 / Telegram / Google / MiniApp / 2FA / MFA）、注册页、找回密码、用户门户概览、每日签到与积分续期、客户端线路测速与一键导入、观影历史与收藏、流量配额、邀请码、个人资料与媒体库偏好。
- **全量原生自绘 6 大重型模块**：原生网页播放器（`WebPlayerClient` / `useWebPlayer`，支持多线路测速、HTML5 + `hls.js`、片源/音轨/WebVTT 字幕与断点续播）、追更与求片订阅（`useSubscriptions`，含 TMDB 检索、片库缺集比对与 `.torrent` 种子解析投递）、个人网盘 302（`useCloudPool`，动态驱动表单、9 路扫码 + 光鸭短信授权与目录树选择）、Apple TV 配对（`useAppleTv`）、登录安全中心与活跃设备管理（`useAccountSecurity`）。所有接口严格隔离在 `portal_` 普通用户作用域内。

### 仓库结构

```text
YiYi-portal-sdk/
├── src/                        # @yiyi/portal-sdk 源码（0 运行时依赖，支持 . 与 ./react）
├── tests/                      # SDK Vitest 单元测试
├── examples/                   # 4 套风格迥异的官方示例主题源码与预编译 Mode B 托管包（全部原生自绘 12 模块）
│   ├── README.md               # 4 套主题对比、零代码上传与二次开发说明
│   ├── cinema-noir/            # 暗黑影院风（动态海报墙 + 顶部影院导航 + Hero 续播 + 原生 6 模块）
│   ├── minimal-bento/          # 极简 Bento 亮暗双色风（SVG 环形仪表 + Bottom Dock + ⌘K 命令面板 + 原生 6 模块）
│   ├── cyber-terminal/         # 极客终端 HUD 风（启动序列 + 交互命令行 + ASCII 测速条 + 原生 6 模块）
│   ├── sakura-pastel/          # 二次元柔光樱花风（盖章签到日历 + 彩纸动效 + 侧滑接入抽屉 + 原生 6 模块）
│   └── bundles/                # 预编译校验好的 .zip 静态包 + SHA256SUMS.txt（直接上传可用）
│       ├── cinema-noir.zip
│       ├── minimal-bento.zip
│       ├── cyber-terminal.zip
│       ├── sakura-pastel.zip
│       └── SHA256SUMS.txt
├── starter/                    # Vite + React + TypeScript + Tailwind 干净起始模板
│   ├── src/sdk/ & src/hooks/   # 协议与无头状态层（封装鉴权、轮询、幂等与安全校验）
│   ├── src/theme/tokens.css    # 主题色与圆角设计变量
│   ├── src/pages/              # 登录/注册/找回密码 + 12 个原生自绘门户页面（含网页播放器/追更/网盘 302/Apple TV/安全/设备）
│   └── scripts/build-bundle.mjs# 一键打包并校验 Mode B 托管包 dist.zip
└── docs/
    ├── API_GUIDE.md            # 接口分层、错误码、限流幂等与 Hooks 详细参考
    ├── DEPLOYMENT_GUIDE.md     # CF Pages / Vercel / Caddy / Nginx / Mode B 部署与第三方 OAuth 指南
    ├── openapi-portal-v1.yaml  # OpenAPI 3.1.0 完整接口定义（YAML）
    └── openapi-portal-v1.json  # OpenAPI 3.1.0 完整接口定义（JSON）
```

---

## 零代码开箱体验：4 套官方示例主题包（直接下载上传）

如果你只想先体验不同风格的自定义门户，或作为二次开发的视觉起点，仓库内已预置 **4 套通过真实全链路验证的 Mode B 静态包**（亦可从 [GitHub Releases](https://github.com/YiYi-Product/YiYi-portal-sdk/releases) 直接下载）：

| 主题风格 | 核心亮点 | 预编译下载 | 体积 |
|---|---|---|---|
| **Cinema Noir（暗黑影院风）** | 动态热门海报墙、无侧边栏影院顶栏、Hero 续播卡、横向观影海报条、全量原生 6 模块 | [`examples/bundles/cinema-noir.zip`](./examples/bundles/cinema-noir.zip) | 303.1 KiB |
| **Minimal Bento（极简 Bento 风）** | 瑞士画廊亮/暗双色切换、非对称 Bento 仪表盘、底部悬浮 Dock、**`⌘K` 命令面板**、亮暗联动原生 6 模块 | [`examples/bundles/minimal-bento.zip`](./examples/bundles/minimal-bento.zip) | 308.1 KiB |
| **Cyber Terminal（极客终端 HUD 风）** | 终端自检启动序列、**可交互命令行**（`status`/`ping`/`open player` 等）、ASCII 信号测速条、HUD 原生 6 模块 | [`examples/bundles/cyber-terminal.zip`](./examples/bundles/cyber-terminal.zip) | 298.7 KiB |
| **Sakura Pastel（二次元柔光樱花风）** | 奶油樱花渐变、游戏化签到盖章日历 + 彩纸动效、侧滑快速接入抽屉、柔光樱花原生 6 模块 | [`examples/bundles/sakura-pastel.zip`](./examples/bundles/sakura-pastel.zip) | 306.8 KiB |

**3 步零代码启用**：
1. 下载上方任意 `.zip` 静态包（完整对比与 SHA-256 校验见 [`examples/README.md`](./examples/README.md) 与 [`examples/bundles/SHA256SUMS.txt`](./examples/bundles/SHA256SUMS.txt)）。
2. 登录 YiYi 后台 `/admin/#/system?group=customPortal` → **内置静态包托管（Mode B）** → 上传 `.zip` → 点击 **「预览」** 在线核验效果。
3. 确认无误后点击 **「发布」** 生效；随时可一键 **「回滚」** 或通过 `/?official=1` 应急回到官方页面。

---

## 一、YiYi 后台前置配置（必读）

在开始开发或部署前，请先登录 YiYi 官方管理后台，进入 **「系统配置 → 自定义门户」**（`/admin/#/system?group=customPortal`）：

1. **先收藏两个永久救生入口（强烈建议加入浏览器书签）**：
   - **永久官方管理后台入口**：`https://你的站点域名/admin/`（无论自定义门户如何配置，该路径始终提供官方不可篡改的后台前端）。
   - **紧急恢复官方登录入口**：`https://你的站点域名/?official=1`（自定义页面白屏或配置异常时，访问此地址可立即强制绕过自定义门户回到官方登录页）。
2. **配置 CORS 允许源白名单（仅外部域名/本地跨域开发需要）**：
   - 填写精确的 `scheme://host[:port]`，例如本地开发填入 `http://localhost:5175`，线上外部站点填入 `https://portal.example.com`。
   - **禁止**使用通配符 `*` 或带路径后缀（末尾不要加 `/`）。
3. **确认管理员登录策略（`adminLoginPolicy`）**：
   - **`BLOCK_ADMIN`（默认，推荐）**：管理员账号尝试在自定义门户登录时，服务端返回 `403 ADMIN_USE_OFFICIAL_CONSOLE`，前端自动提示前往 `/admin/` 登录，杜绝管理员凭据暴露在第三方自定义页面中。
   - **`DOWNGRADE_TO_PORTAL`（可选）**：允许管理员在自定义门户以普通用户身份预览门户，但签发的令牌会强制降级为 `portal_` 作用域（`isAdmin: false`、`allowedMenuKeys: []`），同样无法调用任何管理后台接口。

---

## 二、快速上手方式 A：基于 `starter/` 二次开发（推荐）

适合希望最快拥有完整登录页与用户门户，再按自己喜好深度魔改 UI / 样式 / 动效的服主或开发者。

### 第 1 步：克隆仓库并构建根目录 SDK

> 环境要求：**Node.js >= 18**（推荐使用 Node.js 20 LTS）。

```bash
git clone https://github.com/YiYi-Product/YiYi-portal-sdk.git
cd YiYi-portal-sdk

# 安装并构建根目录 @yiyi/portal-sdk
npm ci
npm run build

# 安装起始模板依赖
cd starter
npm ci
```

### 第 2 步：离线 Mock 模式本地预览（无需连接真实 YiYi 后端）

```bash
npm run dev:mock
```

浏览器打开 `http://localhost:5175`，内置 4 个演示账号（密码填任意非空字符）：

| 用户名 | 演示场景 |
|---|---|
| `demo` | 直接登录进入完整用户门户（概览、每日签到验证码 `7 + 8 = 15`、积分/续期码续期、客户端线路与测速、观影历史、收藏、流量配额、邀请码、账号设置，以及 **6 大原生自绘模块**：Mock 媒体库网页播放器、追更求片、个人网盘 302、Apple TV 配对、安全中心与活跃登录设备） |
| `tg2fa` | 触发 Telegram Bot 两步确认登录流（约 2 秒后自动模拟确认并通过 `redeem` 进入门户） |
| `mfa` | 触发 TOTP 两步验证码校验（输入 `123456` 登录成功） |
| `admin` | 演示 `ADMIN_USE_OFFICIAL_CONSOLE` 错误提示与一键前往 `/admin/` 的引导链接 |

### 第 3 步：连接真实 YiYi 站点联调

在 `starter/` 目录下复制 `.env.example` 为 `.env.local`：

```bash
cp .env.example .env.local
```

按你的开发习惯二选一编辑 `.env.local`：

- **同源代理联调（推荐，免配 CORS）**：
  ```dotenv
  VITE_YIYI_API_BASE=
  VITE_YIYI_PROXY_TARGET=http://127.0.0.1:18080
  VITE_MOCK_MODE=0
  ```
  （如果 YiYi 部署在远程服务器，可将 `VITE_YIYI_PROXY_TARGET` 改为 `https://你的YiYi域名`。）
- **跨域直连联调**：
  ```dotenv
  VITE_YIYI_API_BASE=https://你的YiYi域名
  VITE_MOCK_MODE=0
  ```
  并先在 YiYi 后台「自定义门户 → CORS 允许源」中添加 `http://localhost:5175`。

启动开发服务器：

```bash
npm run dev
```

### 第 4 步：自由修改样式与页面（架构分层建议）

- **保持不动的协议层**：`src/sdk/client.ts` 与 `src/hooks/index.ts` 已封装好 `portal_` 鉴权、TG 轮询限频、积分兑换幂等 `operationId`、客户端安全导入白名单校验、网盘凭据字段过滤与 Play Agent 播放协议。
- **完全自由定制的视觉层**：
  - 修改 `src/theme/tokens.css` 即可一键统一切换全部 12 个原生页面（含网页播放器、追更求片、个人网盘 302、Apple TV、安全中心、登录设备）的配色、背景、圆角与明暗主题。
  - 修改或彻底重写 `src/pages/*` 与 `src/components/*`（自由引入动画库、3D 背景、海报墙或任意组件库，基于 `src/hooks/` 构建页面，无需担心破坏底层鉴权与安全约定）。

---

## 三、快速上手方式 B：在已有项目中独立引入 `@yiyi/portal-sdk`

如果你已有自己的 React / Vue / Next.js / Nuxt / Svelte 或原生 TypeScript 前端项目，可以直接安装 SDK 使用。

### 1. 安装

直接从 GitHub 安装（包内已配置 `prepare` 构建脚本，安装时自动编译输出 `dist/`）：

```bash
npm install github:YiYi-Product/YiYi-portal-sdk
```

或在本地克隆后通过本地路径引用：

```bash
npm install ../YiYi-portal-sdk
```

SDK 提供 2 个导出入口：
- `@yiyi/portal-sdk`：核心客户端 `createPortalClient`、`WebPlayerClient`、网盘驱动助手、`YiYiApiError`、存储适配器、类型定义（框架无关，0 运行时依赖）
- `@yiyi/portal-sdk/react`：18 个无头 React Hooks 与 `<PortalProvider>`

### 2. 完整 TypeScript 使用示例（框架无关）

```ts
import { createPortalClient, YiYiApiError } from "@yiyi/portal-sdk";

// 1. 初始化客户端
// - 同源反代 / Mode B 站内静态包：baseUrl 留空 ""
// - 独立外部域名跨域调用（Mode A1）：baseUrl 填 YiYi 站点地址，如 "https://media.example.com"
const yiyi = createPortalClient({
  baseUrl: "https://media.example.com",
  onUnauthorized: () => {
    // 令牌过期时自动回到登录页
    window.location.hash = "#/login";
  },
});

// 2. 启动引导：一次获取品牌、授权状态、登录方式与托管模式
const boot = await yiyi.bootstrap();
console.log(boot.branding.systemName, boot.auth.telegram.enabled, boot.portal.mode);

// 3. 密码登录（完整三态分流 + 管理员 /admin/ 引导）
try {
  const result = await yiyi.auth.login("alice", "your-password");

  if (result.status === "authenticated") {
    console.log("登录成功:", result.user.username, result.user.tokenScope); // "PORTAL"
  } else if (result.status === "pending_approval") {
    // 等待 Telegram Bot 点击「允许登录」（SDK 自动 >=2s 轮询、后台自动暂停，通过后自动 redeem）
    const session = await yiyi.auth.waitForApproval(result, {
      onStatus: (st) => console.log("审批状态:", st.status),
    });
    console.log("TG 审批通过:", session.user.username);
  } else if (result.status === "mfa_required") {
    // 提交 6 位 TOTP 动态码或 10 位恢复码
    const session = await yiyi.auth.verifyMfa(result.mfaTicket, "123456");
    console.log("MFA 验证通过:", session.user.username);
  }
} catch (err) {
  if (err instanceof YiYiApiError) {
    if (err.isAdminMustUseOfficialConsole) {
      // 管理员在 BLOCK_ADMIN 策略下应引导前往官方后台
      window.location.assign(`${yiyi.baseUrl}/admin/`);
    } else if (err.isRateLimited) {
      console.warn(`请求过于频繁，请 ${err.retryAfterSeconds ?? 60} 秒后重试`);
    } else if (err.isTelegramDeliveryError && err.botUrl) {
      console.warn(`请先向 Bot 发送 /start: ${err.botUrl}`);
    } else {
      console.error(err.message);
    }
  }
}

// 4. Telegram / Google 登录示例
// - Telegram MiniApp（自动读取 window.Telegram.WebApp.initData）:
//   await yiyi.auth.loginWithTelegramMiniApp();
// - Telegram ID 免密确认登录:
//   const pending = await yiyi.auth.startTelegramLogin("123456789");
//   await yiyi.auth.waitForApproval(pending);
// - Google Sign-In（GIS 回调 credential）:
//   await yiyi.auth.loginWithGoogle({ credential, registrationCode });

// 5. 登录后：概览、每日签到、积分续期、客户端测速与安全一键导入
const overview = await yiyi.me.getOverview();
console.log("到期时间:", overview.profile.expiresAt, "线路数:", overview.serverCount);

// 每日算术验证码签到
const captcha = await yiyi.checkin.getCaptcha();
// 展示 captcha.question，用户输入答案后提交：
// await yiyi.checkin.submit(captcha.token, userAnswer);

// 积分兑换续期（SDK 内置 UUID operationId，网络重试不会重复扣分）
// await yiyi.renewal.exchangePoints();

// 客户端线路测速与安全一键导入
const [embyConfig, importApps] = await Promise.all([
  yiyi.clients.getEmbyConfig(),
  yiyi.clients.getImportApps(),
]);
const firstServer = embyConfig.servers[0];
if (firstServer) {
  const probe = await yiyi.clients.probeServerLatency(firstServer.url);
  console.log(`${firstServer.name} 延迟:`, probe.reachable ? `${probe.latencyMs}ms` : "不可达");

  const firstApp = importApps.apps[0];
  const importUrl = yiyi.clients.buildSafeImportUrl(firstApp?.importUrlTemplate, {
    serverUrl: firstServer.url,
    serverName: firstServer.name,
    username: embyConfig.username,
  });
  // importUrl 会自动拦截 http/https/javascript/data 等不安全协议
  console.log("安全导入链接:", importUrl);
}

// 6. 原生接入重型模块（网页播放器 / 追更求片 / 个人网盘 302 / Apple TV）
const { api: playerApi } = await yiyi.player.connect();
const views = playerApi ? await playerApi.getViews() : [];
const subOverview = await yiyi.subscriptions.getOverview();
const cloudGroups = await yiyi.cloud.listMyDrivers();
console.log("媒体库数:", views.length, "我的订阅:", subOverview.myActiveCount, "网盘驱动:", cloudGroups.length);

// 7. 退出登录（自动使用 keepalive 吊销服务端会话并清空本地存储）
await yiyi.auth.logout();
```

### 3. React 项目无头 Hooks 速查

```tsx
import { createPortalClient } from "@yiyi/portal-sdk";
import {
  PortalProvider,
  usePortalBootstrap,
  useAuthSession,
  useLoginFlow,
  usePortalOverview,
  useClients,
  useWebPlayer,
  useSubscriptions,
  useCloudPool,
  useAppleTv,
} from "@yiyi/portal-sdk/react";

const client = createPortalClient({ baseUrl: "" });

export function App() {
  return (
    <PortalProvider client={client}>
      <MyCustomPortal />
    </PortalProvider>
  );
}
```

全部 18 个 Hooks 详细签名与返回值见 [`docs/API_GUIDE.md`](./docs/API_GUIDE.md#7-全部-18-个无头-react-hooksyiyiportal-sdkreact)。

---

## 四、上线部署实操（两种模式任选）

YiYi Media 支持两种零侵入上线方式，均同时兼容单机版（`main`）、分布式同机版（`v2-all-in-one`）与分布式多机版（`v3-multi-host`）：

### 模式 1：站内静态包托管（Mode B — 无需第二台服务器）

适合不想额外维护前端托管平台的服主，直接将构建产物上传到 YiYi 后台由网关托管：

1. **构建并校验 `dist.zip`**：
   ```bash
   cd starter
   VITE_YIYI_API_BASE="" npm run build:bundle
   ```
   > 自行使用其他前端框架构建时，请确保使用**相对资源路径**（Vite 加 `--base=./`），`index.html` 位于 ZIP 根目录，不含符号链接、`.env`、可执行文件或 Service Worker 脚本，文件数 ≤ 500，解压体积 ≤ 50 MiB，压缩包 ≤ 15 MiB。
2. **后台上传与预演**：
   - 打开 `/admin/#/system?group=customPortal` → 选择 **内置静态包托管（Mode B）**。
   - 上传 `starter/dist.zip`（状态为 `STAGED`，不影响线上访问）。
   - 点击该版本行的 **「预览」**，后台会通过签名预览 Cookie 在新标签页打开 `/?previewBundle=<releaseId>` 供管理员先行实测页面与资源加载。
3. **发布与域隔离选择**：
   - **双域隔离（强烈推荐）**：将两个域名同时解析到 YiYi 服务器，例如 `portal.example.com` 访问自定义门户、`admin.example.com` 在后台填写为 **「管理员专用域名（`adminOnlyHost`）」**。浏览器同源策略会将自定义门户与管理后台彻底隔离开来。
   - **单域共享同源**：若只使用一个域名，点击 **「发布」** 时需确认「同源受信任代码模式」提示（仅在前端代码完全由你自己编写/审计时使用）。
4. **一键回滚与应急逃生**：
   - 后台最多自动保留最近 5 个版本，随时可点击 **「回滚」** 切回上一版本，或将模式切回「官方默认」。
   - 若自定义页面出现异常或白屏，随时访问 `https://你的域名/?official=1` 立即切回官方登录页，或访问 `https://你的域名/admin/` 进入官方管理后台。

### 模式 2：外部独立域名托管（Mode A — 最强浏览器同源隔离）

适合托管在 **Cloudflare Pages / Vercel / Netlify**（Mode A1）或通过 **Caddy / Nginx 同域反代**（Mode A2）的场景：

1. **以 Cloudflare Pages / Vercel（Mode A1）为例**：
   - **构建根目录（Root directory）**：保持为仓库根目录 `.`（不要设为 `starter`）。
   - **构建命令（Build command）**：
     ```bash
     npm ci && npm run build && npm --prefix starter ci && npm --prefix starter run build
     ```
   - **输出目录（Output directory）**：`starter/dist`。
   - **环境变量**：`VITE_YIYI_API_BASE=https://你的YiYi域名`。
   - 在 YiYi 后台「自定义门户」中：
     - 将自定义前端域名（如 `https://portal.example.com`）加入 **CORS 允许源白名单**；
     - 可按需将门户模式设为 `EXTERNAL_HEADLESS` 并填写 `externalPortalUrl`，让访问 YiYi 根域名 `/` 的用户自动跳转到你的外部自定义门户。
2. **Caddy v2 / Nginx 反代模板与第三方登录/播放器检查项**：
   - 完整的 Caddy / Nginx 代理规则（代理 `/api/*`、`/mcp`、`/admin*`）、Telegram Bot `/setdomain` 与 MiniApp 配置、Google OAuth 授权来源设置、WebPlayer HTTPS 与 CSP 要求，请参阅 [`docs/DEPLOYMENT_GUIDE.md`](./docs/DEPLOYMENT_GUIDE.md)。

---

## 五、常见问题与排错（FAQ）

1. **登录提示 `ADMIN_USE_OFFICIAL_CONSOLE`（HTTP 403）**
   - 这是默认安全保护机制：管理员账号不允许在自定义门户中直接签发后台令牌。请点击提示中的 `/admin/` 链接进入官方管理后台登录；若希望管理员也能在自定义门户以普通用户视角登录预览，可在后台将 `adminLoginPolicy` 调整为 `DOWNGRADE_TO_PORTAL`（仍只会签发受限的 `portal_` 令牌）。
2. **浏览器报错 `CROSS_ORIGIN_ADMIN_DENIED`（HTTP 403）**
   - 跨域页面请求了管理端接口（如 `/api/auth/admin/**`、`/api/config/system-settings/**`）。自定义门户只能调用公开与用户自服务接口，详见 [`docs/API_GUIDE.md`](./docs/API_GUIDE.md)。
3. **接口返回 `PORTAL_SCOPE_DENIED`（HTTP 403）**
   - 当前使用的是 `portal_` 门户作用域令牌，服务端拒绝其访问后台管理接口以及隐藏在 `/api/auth/me/` 下的管理/高危接口（如 `/api/auth/me/mfa/**`）。管理员安全与 MFA 管理请前往官方后台 `/admin/#/account-security`。
4. **站内托管静态包报 `SERVICE_WORKER_FORBIDDEN`（HTTP 403）**
   - 为防止自定义前端注册根作用域 Service Worker 劫持 `/admin/` 或 `/api/*`，网关会主动拒绝 `Service-Worker: script` 请求并限制 `worker-src blob:`。请不要在自定义门户中启用 PWA Service Worker。
5. **自定义前端白屏 / 误配置无法进入后台怎么办？**
   - 直接访问 `https://你的域名/admin/` 进入官方管理后台（永远不受自定义门户影响），或访问 `https://你的域名/?official=1` 强制加载官方登录页，随后在「系统配置 → 自定义门户」一键回滚或切回官方默认模式。
6. **开启 Telegram Login Widget 后浏览器控制台出现 `EvalError`？**
   - 上游 `https://telegram.org/js/telegram-widget.js` 在解析 `data-onauth` 属性时内部调用了 `new Function(...)`，在严格 CSP（未开启 `'unsafe-eval'`）下会触发控制台报错。**切勿为了消除该报错在 CSP 中放开 `'unsafe-eval'`**；如需零控制台报错，请改用 Telegram ID 免密确认登录（`startTelegramLogin`）、Telegram MiniApp 登录（`loginWithTelegramMiniApp`），或改用 Widget 的 `data-auth-url` 跳转回调模式。
7. **外部自定义门户打开 WebPlayer 播放失败 / 节点未显示 / 提示 CORS 冲突？**
   - 请同时检查两点：① HTTPS 页面下所有播放节点（Play Agent）必须全部使用 `https://`（SDK 在 HTTPS 门户下会自动过滤 `http://` 线路避免触发浏览器 Mixed Content 拦截，若发现某节点未出现在播放器线路列表中，请先为其配置 HTTPS）；② **`YiYi-play-agent` 自身已经输出完整 CORS 头，切勿在 Play Agent 外层 Nginx/Caddy 反代上再次添加 `Access-Control-Allow-Origin`**，否则会出现重复头导致浏览器直接拒绝播放。

---

## 开源许可

本项目基于 [MIT License](./LICENSE) 开源。
