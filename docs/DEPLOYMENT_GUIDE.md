# YiYi Media Custom Portal Deployment & Operations Guide

This guide covers every supported way to host a custom Login & User Portal built with `@yiyi/portal-sdk` or `portal-starter/`, across all three YiYi Media deployment topologies (**Standalone `main`**, **Distributed All-in-One `v2-all-in-one`**, and **Distributed Multi-Host `v3-multi-host`**).

---

## 1. Hosting Modes at a Glance

| Mode | Where Custom UI Runs | Admin Console Isolation | Best For |
|---|---|---|---|
| **Mode A1 — External Headless + CORS** *(Recommended MVP)* | Cloudflare Pages, Vercel, Netlify, or separate Nginx (`https://portal.example.com`) calling YiYi API (`https://admin.example.com/api/*`) | **Strongest** (browser Same-Origin Policy isolates custom JS & `localStorage` from `/admin/`) | Operators deploying static frontends on CF Pages / Vercel / Netlify |
| **Mode A2 — Same-Origin Outer Reverse Proxy** | Single domain (`https://media.example.com`) with outer Caddy / Nginx routing `/api/*`, `/mcp`, `/admin*` to YiYi and `/` to custom static files | Shared origin (only deploy trusted code you control) | Operators who want a single domain without CORS preflights |
| **Mode B — Built-in Static Bundle Upload** *(Phase 2B)* | Uploaded `dist.zip` stored in `YiYi-control-config`, cached by `gateway`, served by YiYi Nginx — works identically across Standalone, `v2`, and `v3-multi-host` | **Dual-Host (`portal.` vs `admin.`)**: Strong SOP isolation. **Single-Domain**: Shared-Origin Trusted Code Mode (explicit opt-in required) | Single-VPS / NAS operators who want zero second server & 1-click Admin Console upload/rollback |

### Emergency Escape Hatch (Zero Lockout Guarantee)
Regardless of custom portal mode or broken custom code:
- **Official Admin Console**: Always reachable at `https://<your-yiyi-host>/admin/` (served from immutable built-in image assets with strict CSP).
- **Official Default Portal Bypass**: Append `/?official=1` to bypass custom redirects/bundles for troubleshooting.

---

## 2. Mode A1 — External Headless Hosting (CF Pages / Vercel + Gateway CORS)

### Step 1: Configure YiYi Admin Console
1. Sign in to `https://admin.example.com/admin/`.
2. Open **系统配置 → 自定义门户**:
   - **Mode**: `EXTERNAL_HEADLESS`
   - **External Portal URL**: `https://portal.example.com`
   - **CORS Allowed Origins**: add exact origin `https://portal.example.com` (no trailing slash, no `*`, no wildcards, no path).
   - **Admin Login Policy**: keep default `BLOCK_ADMIN` (recommended — admins always sign in at `/admin/`).
   - **100% Native Headless Architecture**: All user-facing modules (Web Player, Subscriptions & Torrents, Personal Cloud 302, Apple TV, Security Center, Active Sessions) are rendered natively via `@yiyi/portal-sdk` with unified styling and zero `<iframe>` embeds.

### Step 2: Configure Starter Environment & Deploy
Set the API origin in `.env.production` (or CF Pages / Vercel environment variables):
```env
VITE_YIYI_API_BASE=https://admin.example.com
```
Build command: `npm run build` · Output directory: `dist`.

Add SPA fallback routing on your host:
- **Cloudflare Pages** (`public/_redirects`):
  ```text
  /* /index.html 200
  ```
- **Vercel** (`vercel.json`):
  ```json
  { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
  ```

> **Note on CORS Headers**: YiYi Gateway handles `OPTIONS` preflight before license enforcement, strips any upstream wildcard `Access-Control-*`, and exposes `X-Favorites-Limit, Retry-After, Content-Disposition, X-YiYi-Portal-Contract`. Never add duplicate `Access-Control-Allow-Origin` headers in an outer reverse proxy in front of Gateway.

---

## 3. Mode A2 — Same-Origin Outer Reverse Proxy Templates

Build `portal-starter` with empty `VITE_YIYI_API_BASE=` (same-origin relative `/api/*` calls). Route `/api/*`, `/mcp`, and `/admin*` to YiYi (`127.0.0.1:18080`, or the `edge` host in `v3-multi-host`), and serve your custom `dist/` at `/`.

### Caddy v2 Template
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

### Nginx Template
```nginx
server {
    listen 443 ssl http2;
    server_name media.example.com;

    # Official YiYi API, MCP, and Admin Console
    location ^~ /api/   { proxy_pass http://127.0.0.1:18080; include /etc/nginx/proxy_params; }
    location =  /mcp    { proxy_pass http://127.0.0.1:18080; include /etc/nginx/proxy_params; }
    location =  /admin  { return 301 /admin/; }
    location ^~ /admin/ { proxy_pass http://127.0.0.1:18080; include /etc/nginx/proxy_params; }

    # Custom Portal SPA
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

> Notice you do **NOT** need extra proxy rules for `/_yiyi/` or `/drive-logos/` — official production builds namespace all assets cleanly under `/admin/`.

---

## 4. Mode B — Built-in Static Bundle Hosting (`dist.zip` Upload)

Works identically across **Standalone**, **`v2-all-in-one`**, and **`v3-multi-host`** (bundles are stored in `config`'s persistent uploads directory and automatically pulled/cached by every `gateway` edge instance — zero `compose.yaml` edits required).

### Step 1: Build a Validated Bundle
In `portal-starter/`:
```bash
VITE_YIYI_API_BASE="" npm run build:bundle
```
`scripts/build-bundle.mjs` builds with `--base=./` and validates:
- `index.html` exists at ZIP root
- Total ZIP ≤ 15 MiB, extracted size ≤ 50 MiB, file count ≤ 500
- No symlinks, no path traversal (`..`), no `.env`/secret files, no Service Worker scripts (`sw.js`)

### Step 2: Upload, Preview & Publish in Admin Console
1. Open `/admin/#/system?group=customPortal` → **内置静态包（Mode B）**.
2. Upload `dist.zip` (status starts as `STAGED`).
3. Click **预览** (`/?previewBundle=<releaseId>`) to verify before going live.
4. Click **发布** (or **一键回滚** anytime to restore the previous release; up to 5 releases are retained).

### Dual-Host Mode B vs Shared-Origin Mode B (Security Recommendation)
- **Dual-Host Mode B (Recommended)**: Point two domains at the same YiYi instance:
  - `portal.example.com` → serves your uploaded custom bundle at `/` (blocks `/admin/`).
  - `admin.example.com` → configured as **Admin-Only Host (`adminOnlyHost`)** in Custom Portal settings; serves `/admin/` on an isolated browser origin.
  - Result: Zero second server + **full browser Same-Origin Policy isolation** between custom portal JS and admin sessions!
- **Single-Domain Shared-Origin Mode B**: Both `/` (custom bundle) and `/admin/` share one origin. Browser SOP **cannot** prevent JavaScript on `/` from reading same-origin `localStorage` or making same-origin requests. Only enable this when you exclusively run trusted code you authored/audited yourself, and confirm the explicit **"同源受信任代码模式"** warning when publishing.
- **Service Worker Restriction**: Gateway actively blocks `Service-Worker: script` (`403 SERVICE_WORKER_FORBIDDEN`) and enforces `worker-src blob:` on Mode B portals so custom bundles cannot register a root-scoped Service Worker over `/admin/` or `/api/*`.

---

## 5. Third-Party Auth & WebPlayer Operational Checklist

### 5.1 Telegram Login Widget & MiniApp
- **Bot Domain**: Run `/setdomain` in `@BotFather` and set the **exact domain where the custom portal is hosted** (e.g., `portal.example.com` for Mode A1 / Dual-Host Mode B, or `media.example.com` for Mode A2 / Single-Domain Mode B). Telegram only allows one Login Widget domain per bot.
- **Strict CSP & `telegram-widget.js` (`data-onauth`) Note**: Upstream `https://telegram.org/js/telegram-widget.js` parses the `data-onauth` callback attribute using `new Function(...)`, which triggers a console `EvalError` under strict CSP (such as Mode B's default `script-src` without `'unsafe-eval'`). **Never add `'unsafe-eval'` to CSP** — operators who want zero console `EvalError` should use Telegram Bot confirmation (`startTelegramLogin`), Telegram MiniApp (`loginWithTelegramMiniApp`), or the widget's `data-auth-url` redirect callback mode instead of `data-onauth`.
- **MiniApp URL**: Update `@BotFather` Menu Button / WebApp URL (and YiYi's `yiyi.telegram.miniapp-url`) to the custom portal's HTTPS URL. Include `<script src="https://telegram.org/js/telegram-web-app.js"></script>` in your custom `index.html` and call `yiyi.auth.loginWithTelegramMiniApp()`.
- **Bot Deep Links (`tg_bind` & Invite Links)**: Configure `registerUrlTemplate` in Custom Portal settings (e.g. `https://portal.example.com/register?code={code}`) if your custom portal uses History routing instead of `#/register?code={code}`. `@yiyi/portal-sdk`'s `parseDeepLink()` parses both hash and path formats automatically.

### 5.2 Google OAuth (Google Identity Services)
- In Google Cloud Console → **APIs & Services → Credentials → OAuth 2.0 Client ID → Authorized JavaScript origins**, register:
  - Your custom portal origin (e.g., `https://portal.example.com`)
  - Your official admin origin (e.g., `https://admin.example.com`) if admins also use Google Sign-In.
- Do **NOT** set `Cross-Origin-Opener-Policy: same-origin` on your custom portal host (it breaks the GSI popup flow; omit COOP or use `same-origin-allow-popups`).
- Ensure your custom portal CSP allows `https://accounts.google.com` in `script-src` and `frame-src`.

### 5.3 WebPlayer Cross-Origin Playback & Cloud 302 Redirects
- **HTTPS Mandatory in Mode A**: CF Pages / Vercel portals run on `https://`. Both your YiYi Gateway **and** all user-facing Play Agent URLs MUST use `https://` — browsers block `http://` media/fetch calls from HTTPS pages (Mixed Content).
- **⚠️ CRITICAL — NEVER Add Duplicate CORS Headers on Play Agent's Outer Proxy**:
  - `YiYi-play-agent` ALREADY emits `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: *`, and `Access-Control-Allow-Methods: GET,POST,DELETE,HEAD,OPTIONS` (`204`).
  - Adding `add_header Access-Control-Allow-Origin ...` in Nginx or Caddy in front of Play Agent causes **duplicate `Access-Control-Allow-Origin` headers**, which browsers immediately reject, breaking ALL WebPlayer playback!
- **CSP for Cloud 302 Direct Playback & HLS**: Play Agent returns `302` redirects to dynamic cloud storage CDNs (115, Aliyun, Quark, Baidu, etc.), and native HLS playback via `hls.js` uses blob Web Workers. Ensure your custom portal CSP allows `connect-src 'self' https: wss:`, `media-src 'self' blob: https:`, `img-src 'self' data: blob: https:` (for QR codes & Emby posters), and `worker-src blob:` (Mode B sets all of these by default).
