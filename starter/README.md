# YiYi Custom Portal Starter (`yiyi-portal-starter`)

Vite + React + TypeScript + Tailwind CSS starter template for building **100% self-rendered, unified-style** custom YiYi Media **Login Pages & User Portals** (zero `<iframe>` embeds).

## Architecture: Headless Logic vs. Replaceable Skin

- `src/sdk/client.ts` & `src/hooks/` — Protocol & security layer powered by `@yiyi/portal-sdk`. **Do not replace with raw `fetch()`.**
- `src/theme/tokens.css` — CSS custom properties for instant theming across every page (including the native Web Player, Subscriptions, Personal Cloud 302, Apple TV, Security Center, and Active Sessions).
- `src/pages/` — 12 complete, native, unopinionated pages ready to customize or restyle freely:
  - `OverviewPage` · `PlayerPage` (HTML5 + `hls.js` + WebVTT subtitles + resume) · `SubscriptionsPage` (TMDB search + library diff + `.torrent` upload) · `CloudDrivePage` (302 personal pool + QR/SMS login + folder picker) · `AppleTvPage` · `ClientsPage` · `HistoryPage` · `TrafficPage` · `InvitationsPage` · `AccountPage` · `SecurityPage` · `SessionsPage`

## Quickstart

### 1. Prototype Offline (Zero Backend Required)

```bash
npm install
npm run dev:mock
```

Demo accounts in mock mode (`VITE_MOCK_MODE=1`):
- `demo` / `demo123` — instant login to full 12-module portal (including mock Play Agent media library, subscriptions, 115 cloud pool, Apple TV, security, and sessions)
- `tg2fa` / `demo123` — simulates Telegram 2FA approval flow (auto-approves after ~2.5s)
- `mfa` / `demo123` — simulates TOTP MFA challenge (enter `123456`)
- `admin` / `demo123` — demonstrates `ADMIN_USE_OFFICIAL_CONSOLE` redirect link to `/admin/`

### 2. Connect to a Live YiYi Server

Copy `.env.example` to `.env.local`:
- **Same-origin / dev proxy**: leave `VITE_YIYI_API_BASE=` empty and set `VITE_YIYI_PROXY_TARGET=http://127.0.0.1:18080`.
- **Cross-origin (Mode A1)**: set `VITE_YIYI_API_BASE=https://media.example.com` and add your frontend origin to YiYi Admin → System Settings → Custom Portal → CORS Allowed Origins.

```bash
npm run dev
```

### 3. Build Hosted Bundle (`dist.zip`) for Mode B Upload

```bash
npm run build:bundle
```

Upload the generated `dist.zip` in YiYi Admin → System Settings → Custom Portal → Static Bundles.
For deployment details (Cloudflare Pages, Caddy, Nginx, Dual-Host, Telegram/Google OAuth, WebPlayer HTTPS/CORS), see `docs/portal-api/DEPLOYMENT_GUIDE.md`.
