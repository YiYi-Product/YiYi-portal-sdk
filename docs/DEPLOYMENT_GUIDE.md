# YiYi Media 自定义门户部署与运维指南

本文档涵盖基于 `@yiyi/portal-sdk`、`starter/` 或 `examples/` 构建自定义登录页与用户门户的全部官方部署方式，同时兼容 YiYi Media 全部三种部署形态：**单机版（`main`）**、**分布式·控制面同机（`v2-all-in-one`）**与**分布式·按角色多机（`v3-multi-host`）**。

---

## 1. 托管模式一览

| 托管模式 | 自定义前端运行位置 | 管理后台隔离强度 | 适用场景 |
|---|---|---|---|
| **Mode A1 — 外部独立域名 + 网关 CORS**（推荐） | Cloudflare Pages、Vercel、Netlify 或独立 Nginx（`https://portal.example.com`）跨域调用 YiYi API（`https://admin.example.com/api/*`） | **最强**（浏览器同源策略将自定义 JS / `localStorage` 与 `/admin/` 彻底隔离） | 使用 CF Pages / Vercel / Netlify 托管静态前端的服主 |
| **Mode A2 — 外层反代同域托管** | 单一域名（`https://media.example.com`），由外层 Caddy / Nginx 将 `/api/*`、`/mcp`、`/admin*` 转发给 YiYi，其余路径指向自定义静态目录 | 共享同源（仅部署你自己可控、可信的代码） | 希望使用单一域名且避免跨域预检的服主 |
| **Mode B — 站内内置静态包上传** | 将 `dist.zip` 上传至 `YiYi-control-config` 持久化，由 `gateway` 拉取缓存并经 YiYi 网关托管（单机、`v2`、`v3-multi-host` 通用） | **双域（`portal.` 与 `admin.` 分离）**：强同源隔离。<br>**单域共享**：同源受信任代码模式（发布时需显式确认） | 不想维护第二台服务器，希望在后台一键上传、预览、发布与回滚的服主 |

### 永久救生入口（零锁死保障）

无论自定义门户如何配置，即使自定义页面白屏或代码异常，以下两个入口始终有效：

- **永久官方管理后台**：`https://<你的YiYi域名>/admin/`（始终由内置不可篡改的官方前端提供服务，并启用严格 CSP）。
- **紧急切回官方登录页**：访问 `https://<你的YiYi域名>/?official=1`，立即绕过自定义跳转与静态包进行排障恢复。

---

## 2. Mode A1 — 外部独立域名托管（Cloudflare Pages / Vercel + CORS）

### 第 1 步：配置 YiYi 官方后台

1. 登录 `https://admin.example.com/admin/`。
2. 进入 **系统配置 → 自定义门户**（`/admin/#/system?group=customPortal`）：
   - **托管模式**：选择 `EXTERNAL_HEADLESS`（外部独立门户）
   - **外部自定义门户地址（`externalPortalUrl`）**：填写 `https://portal.example.com`
   - **CORS 允许源白名单**：精确填写 `https://portal.example.com`（**不要**带末尾 `/`，**不要**使用 `*`、通配符或路径后缀）
   - **管理员登录策略（`adminLoginPolicy`）**：建议保持默认 `BLOCK_ADMIN`（管理员统一在 `/admin/` 登录）
   - **100% 全量原生自绘架构**：网页播放器、追更与求片订阅、个人网盘 302、Apple TV 配对、安全中心与活跃设备管理均由 `@yiyi/portal-sdk` 原生渲染，零 `iframe` 嵌入、全站视觉风格一致。

### 第 2 步：在 Cloudflare Pages / Vercel 配置构建与发布

由于 `starter/`（以及 `examples/*`）通过本地路径依赖仓库根目录的 `@yiyi/portal-sdk` 编译产物，**必须保持构建根目录为仓库根目录 `.`**，先构建根 SDK 再构建前端：

- **构建根目录（Root directory）**：`.`（不要设为 `starter`）
- **构建命令（Build command）**：
  ```bash
  npm ci && npm run build && npm --prefix starter ci && npm --prefix starter run build
  ```
  > 如需部署 `examples/` 中的某套官方示例主题（以 `cinema-noir` 为例），可将后半段替换为 `npm --prefix examples/cinema-noir ci && npm --prefix examples/cinema-noir run build`，并将输出目录改为 `examples/cinema-noir/dist`。
- **输出目录（Output directory）**：`starter/dist`
- **环境变量**：
  ```dotenv
  VITE_YIYI_API_BASE=https://admin.example.com
  ```

如使用 History 路由而非 Hash 路由，请在静态托管平台配置 SPA 回退规则：

- **Cloudflare Pages**（`starter/public/_redirects`）：
  ```text
  /* /index.html 200
  ```
- **Vercel**（仓库根目录 `vercel.json`）：
  ```json
  { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
  ```

> **CORS 响应头提醒**：YiYi 网关会在授权检查前直接响应 `OPTIONS` 预检请求，自动清理上游通配符 `Access-Control-*`，并暴露 `X-Favorites-Limit`、`Retry-After`、`Content-Disposition`、`X-YiYi-Portal-Contract`。**切勿在 YiYi 网关外层的反代上重复添加 `Access-Control-Allow-Origin`**。

---

## 3. Mode A2 — 外层反代同域托管模板（Caddy / Nginx）

将 `VITE_YIYI_API_BASE=` 留空构建 `starter/`（或任意自定义前端），使其默认发起同源相对路径 `/api/*` 请求。外层反代把 `/api/*`、`/mcp`、`/admin*` 转发至 YiYi 网关（`127.0.0.1:18080`，`v3-multi-host` 指向 `edge` 节点），其余路径直接返回你的静态文件目录。

### Caddy v2 配置模板

```caddyfile
media.example.com {
    @yiyi path /api/* /mcp /admin /admin/*
    handle @yiyi {
        reverse_proxy 127.0.0.1:18080
    }

    handle {
        root * /var/www/yiyi-custom-portal
        try_files {path} /index.html
        file_server
    }
}
```

### Nginx 配置模板

```nginx
server {
    listen 443 ssl http2;
    server_name media.example.com;

    # YiYi 官方接口、MCP 与官方管理后台
    location ^~ /api/   { proxy_pass http://127.0.0.1:18080; include /etc/nginx/proxy_params; }
    location =  /mcp    { proxy_pass http://127.0.0.1:18080; include /etc/nginx/proxy_params; }
    location =  /admin  { return 301 /admin/; }
    location ^~ /admin/ { proxy_pass http://127.0.0.1:18080; include /etc/nginx/proxy_params; }

    # 自定义门户 SPA
    location / {
        root /var/www/yiyi-custom-portal;
        try_files $uri $uri/ /index.html;

        location = /index.html {
            add_header Cache-Control "no-cache, no-store, must-revalidate" always;
        }
        location ^~ /assets/ {
            add_header Cache-Control "public, max-age=31536000, immutable" always;
        }
    }
}
```

> 无需额外为 `/_yiyi/` 或 `/drive-logos/` 编写反代规则——官方生产构建已将后台静态资源统一收敛在 `/admin/` 下。

---

## 4. Mode B — 站内内置静态包托管（`dist.zip` 上传）

单机版、`v2-all-in-one` 与 `v3-multi-host` 均开箱支持：静态包持久化在 `config` 服务的上传目录中，所有 `gateway` 边缘实例自动拉取并缓存，无需改动任何 `compose.yaml`。

### 第 1 步：构建并通过静态包安全校验

在仓库根目录完成 SDK 构建（`npm ci && npm run build`）后，进入 `starter/`（或任意 `examples/<主题名>/` 目录）：

```bash
VITE_YIYI_API_BASE="" npm run build:bundle
```

内置的 `scripts/build-bundle.mjs` 会使用 `--base=./` 构建并执行以下硬校验：
- ZIP 根目录必须存在 `index.html`
- 压缩包体积 ≤ 15 MiB、解压总体积 ≤ 50 MiB、文件总数 ≤ 500
- 严禁包含符号链接、路径穿越（`..`）、`.env` 凭据文件、可执行文件或 Service Worker 脚本（如 `sw.js`）

### 第 2 步：在管理后台上传、预览与发布

1. 打开 `/admin/#/system?group=customPortal` → 选择 **内置静态包托管（Mode B）**。
2. 上传 `dist.zip`（初始状态为 `STAGED`，不影响当前线上访问）。
3. 点击该版本行的 **「预览」**，后台通过签名预览 Cookie 在新标签页打开 `/?previewBundle=<releaseId>` 供管理员先行实测。
4. 确认无误后点击 **「发布」**；后台默认保留最近 5 个历史版本，随时可一键 **「回滚」**。

### 双域隔离 Mode B 与单域共享 Mode B 安全对比

- **双域隔离 Mode B（强烈推荐）**：将两个域名同时解析到同一台 YiYi 实例：
  - `portal.example.com` → 根路径 `/` 提供上传的自定义静态包（并自动拒绝 `/admin/`）。
  - `admin.example.com` → 在后台配置为 **管理员专用域名（`adminOnlyHost`）**，在独立浏览器源下提供 `/admin/`。
  - **效果**：无需第二台服务器，同时获得与 Mode A1 同等级别的浏览器同源策略隔离。
- **单域共享同源 Mode B**：`/`（自定义静态包）与 `/admin/` 共用同一个域名。浏览器同源策略**无法**阻止 `/` 上的前端脚本读取同源 `localStorage` 或发起同源请求。仅在所有前端代码均由你自己编写或审计时启用，发布时需明确勾选确认「同源受信任代码模式」。
- **Service Worker 禁用保护**：网关会主动拦截 `Service-Worker: script` 请求（返回 `403 SERVICE_WORKER_FORBIDDEN`）并在 Mode B 下强制 `worker-src blob:`，防止自定义包注册根作用域 Service Worker 劫持 `/admin/` 或 `/api/*`。

---

## 5. 第三方登录与原生网页播放器上线检查清单

### 5.1 Telegram Login Widget 与 MiniApp

- **Bot 回调域名**：在 `@BotFather` 执行 `/setdomain`，填入**自定义门户实际所在的域名**（Mode A1 / 双域 Mode B 填 `portal.example.com`；Mode A2 / 单域 Mode B 填 `media.example.com`）。每个 Bot 仅支持绑定一个 Login Widget 域名。
- **严格 CSP 与 `telegram-widget.js`（`data-onauth`）说明**：上游 `https://telegram.org/js/telegram-widget.js` 在解析 `data-onauth` 属性时内部调用了 `new Function(...)`，在未放开 `'unsafe-eval'` 的严格 CSP（如 Mode B 默认策略）下会在控制台产生 `EvalError`。**切勿在 CSP 中添加 `'unsafe-eval'`**；若追求零控制台报错，请改用 Telegram Bot 确认登录（`startTelegramLogin`）、Telegram MiniApp 登录（`loginWithTelegramMiniApp`），或使用 Widget 的 `data-auth-url` 跳转回调模式。
- **MiniApp 入口地址**：将 `@BotFather` 的 Menu Button / WebApp URL（以及 YiYi 配置项 `yiyi.telegram.miniapp-url`）更新为自定义门户的 HTTPS 地址；在自定义 `index.html` 中引入 `<script src="https://telegram.org/js/telegram-web-app.js"></script>` 后调用 `yiyi.auth.loginWithTelegramMiniApp()` 即可。
- **Bot 邀请与绑定深链（`tg_bind` / `code`）**：如果你的自定义门户采用 History 路由而非默认 `#/register?code={code}`，可在后台自定义门户配置 `registerUrlTemplate`（如 `https://portal.example.com/register?code={code}`）。`@yiyi/portal-sdk` 的 `parseDeepLink()` 同时兼容 Hash 与 Path 两种格式。

### 5.2 Google OAuth（Google Identity Services）

- 前往 Google Cloud Console → **API 和服务 → 凭据 → OAuth 2.0 客户端 ID → 已获授权的 JavaScript 来源**，添加：
  - 自定义门户来源（例如 `https://portal.example.com`）
  - 如管理员也使用 Google 登录，同时保留官方后台来源（例如 `https://admin.example.com`）
- **切勿**在自定义门户站点上设置 `Cross-Origin-Opener-Policy: same-origin`（会破坏 GSI 弹窗回调；请省略 COOP 或设为 `same-origin-allow-popups`）。
- 确保自定义门户 CSP 在 `script-src` 与 `frame-src` 中允许 `https://accounts.google.com`。

### 5.3 原生网页播放器跨域播放与网盘 302 直链

- **HTTPS 与 Mixed Content 要求**：托管在 `https://` 下的门户（含 Mode A1 与启用了 HTTPS 的站点），其 YiYi 网关与所有面向用户的播放节点（Play Agent）都**必须使用 `https://`**。SDK 在 HTTPS 门户下会自动跳过 `http://` 线路避免触发浏览器 Mixed Content 拦截；若某个节点未出现在播放器线路列表中，请先为其配置 HTTPS。
- **⚠️ 严禁在 Play Agent 外层反代重复添加 CORS 头**：
  - `YiYi-play-agent` 自身已经完整输出 `Access-Control-Allow-Origin: *`、`Access-Control-Allow-Headers: *` 与 `Access-Control-Allow-Methods: GET,POST,DELETE,HEAD,OPTIONS`（`204`）。
  - 如果在 Play Agent 外层的 Nginx 或 Caddy 上再次配置 `add_header Access-Control-Allow-Origin ...`，会导致响应中出现**重复的 `Access-Control-Allow-Origin` 头**，浏览器会直接拦截全部播放请求！
- **网盘 302 直链与 HLS 播放的 CSP 要求**：Play Agent 会返回 `302` 重定向到各网盘动态 CDN（115、阿里云盘、夸克、百度等），且原生 HLS 播放（`hls.js`）依赖 `blob:` Web Worker。自定义门户的 CSP 需允许：`connect-src 'self' https: wss:`、`media-src 'self' blob: https:`、`img-src 'self' data: blob: https:`（二维码与 Emby 海报）以及 `worker-src blob:`（Mode B 已默认全部配置妥当）。
