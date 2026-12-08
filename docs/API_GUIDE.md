# `@yiyi/portal-sdk` 接口与开发参考指南

本文档汇总 YiYi Media 自定义门户接口分层、`YiYiApiError` 错误码规范、限流与幂等规则、客户端安全导入机制，以及全部 18 个无头 React Hooks（100% 原生自绘，零 `iframe` 嵌入）。完整的机器可读接口定义请参阅同目录下的：

- [`openapi-portal-v1.yaml`](./openapi-portal-v1.yaml)（OpenAPI 3.1.0，101 条路径 / 50 个模型）
- [`openapi-portal-v1.json`](./openapi-portal-v1.json)（与 YAML 完全一致的 JSON 版本）

---

## 1. 安全模型与鉴权约定

- **请求头**：所有登录后接口均通过 `Authorization: Bearer <token>` 传递令牌（由 SDK 自动附加）。**请勿发送 `X-Admin-Token` 或未列入 CORS 白名单的自定义请求头**。
- **门户令牌隔离（`portal_`）**：通过 SDK 发起的登录/注册/OAuth/MiniApp 请求均默认携带 `scope: "PORTAL"`，服务端签发 `portal_<32hex>` 令牌，强制隔离为普通用户视图（`isAdmin: false`、`allowedMenuKeys: []`），无法访问任何管理后台或敏感内部端点。
- **跨域管理员拒绝**：浏览器跨域访问任何管理后台接口将被网关直接拦截并返回 `403 CROSS_ORIGIN_ADMIN_DENIED`。
- **CORS 暴露响应头**：网关在允许的跨域响应上暴露 `X-Favorites-Limit`、`Retry-After`、`Content-Disposition`、`X-YiYi-Portal-Contract`（值为 `1`）。

---

## 2. 接口分层与 SDK 命名空间一览

### Tier 1 — 核心认证、门户引导、账号与客户端（每个自定义门户必备）

| 模块 | SDK 命名空间 | 核心接口 | 说明 |
|---|---|---|---|
| 门户聚合引导 | `client.bootstrap()` | `GET /api/portal/v1/bootstrap` | 一次获取站点品牌、授权状态、初始化状态、可用登录方式（密码/Google/Telegram/注册/找回密码）及门户托管模式；若旧版服务端返回 404，SDK 自动回退并行调用 6 个公开接口 |
| 门户概览聚合 | `client.me.getOverview()` | `GET /api/portal/v1/me/overview` | 一次聚合个人资料、流量配额、签到状态、邀请配置、Apple TV 可用性与线路数（支持 404 自动回退） |
| 热门海报墙 | `client.trending` | `GET /api/media/public/trending-posters` | 公开缓存的 TMDB 热门影视海报列表，适用于登录页背景墙 |
| 登录与二步认证 | `client.auth` | `POST /api/auth/login`、`POST /api/auth/login/approval/status`、`POST /api/auth/login/approval/{approvalId}/resend`、`POST /api/auth/login/redeem`、`POST /api/auth/login/mfa/verify` | 登录返回三态联合类型：`authenticated` / `pending_approval`（TG 确认） / `mfa_required`（TOTP 或恢复码） |
| 第三方与免密登录 | `client.auth` | `POST /api/auth/google`、`POST /api/auth/telegram/oauth`、`POST /api/auth/telegram/miniapp/login`、`POST /api/auth/telegram/start` | 均自动附带 `scope: "PORTAL"`；`loginWithTelegramMiniApp()` 未传参时自动读取 `window.Telegram.WebApp.initData` |
| 注册与账号恢复 | `client.register` | `GET /api/auth/register/status`、`/api/auth/register/{start,verify,activate-existing}`、`/api/auth/register/recovery/{start,complete}`、`/api/auth/telegram/{register/start,register/verify,recovery/start}` | 邮箱/Telegram 注册、过期账号续期激活、账号恢复；配合 `client.auth.parseDeepLink()` 自动提取 `?code=` 邀请码 |
| 找回密码（防枚举 4 步） | `client.passwordReset` | `POST /api/auth/password-reset/{request,send-code,verify-code,reset}` | `request` 返回系统级可用通道，不暴露账号是否存在；`verify-code` 换取 15 分钟有效 `resetToken` |
| 个人资料与会话 | `client.me`、`client.sessions` | `GET /api/auth/me`、`/session-info`、`POST /verify-password`、`PUT /password`、`POST/DELETE /avatar`、`GET /sessions`、`POST /sessions/current`、`DELETE /sessions/{others,{id}}` | `client.auth.logout()` 使用 `keepalive: true` 调用 `POST /api/auth/me/sessions/current` 并清空本地存储；上传头像前 SDK 会先做 2 MiB 体积校验 |
| 账号安全与绑定 | `client.security`、`client.bindings` | `/api/auth/me/security/**`、`/api/auth/me/bind/{email,telegram,telegram/bot}/{start,verify}` | 管理 Telegram 两步登录保护、绑定邮箱/Telegram；`parseDeepLink()` 自动解析 Bot 下发的 `?tg_bind=` 令牌 |
| 客户端线路与导入 | `client.clients` | `GET /api/auth/me/emby-config`、`GET /api/config/client-allow/import-apps` | 获取授权 Emby 服务器列表、客户端白/黑名单与一键导入模板，内置 `/health` 延迟探测与安全 URL 构造 |

### Tier 2 — 运营互动与日常自服务

| 模块 | SDK 命名空间 | 核心接口 | 说明 |
|---|---|---|---|
| 每日签到 | `client.checkin` | `GET/POST /api/auth/me/checkin`、`GET /api/auth/me/checkin/captcha` | 月度签到日历、算术验证码（180 秒有效）与积分奖励 |
| 续期与积分兑换 | `client.renewal` | `POST /api/auth/me/renew`、`GET /api/auth/me/renewal-benefits`、`POST /api/auth/me/renewal-benefits/exchange` | 续期码兑换、累计观影续期进度查询、积分兑换有效期（内置 `operationId` 幂等保护） |
| 流量配额与线路明细 | `client.traffic` | `GET /api/auth/me/traffic-quota`、`GET /api/auth/me/traffic/routes`、`POST /api/auth/me/traffic/routes/quotas/batch` | 支持按 `DAY`/`WEEK`/`MONTH` 统计；`getServerQuotasBatch(servers)` 自动剥离 `MANUAL` 线路的 `manual:` 前缀 |
| 观影历史与收藏 | `client.watch` | `GET /api/auth/me/watch-history`、`DELETE /watch-history/{historyId}`、`GET /activity-log`、`/activity-log/summary`、`GET /favorites`、`POST/DELETE /favorites/{itemId}` | `getFavorites()` 自动解析 `X-Favorites-Limit` 响应头，返回 `{ items, limit, truncated }` |
| 邀请体系 | `client.invitations` | `GET /api/auth/me/invitations{/settings,,/tree}`、`POST /api/auth/me/invitations/codes` | 配额桶、生成邀请码、已邀请列表与邀请树 |
| 媒体库显示偏好 | `client.libraries` | `GET/PUT /api/auth/me/media-libraries` | 控制个人客户端可见的媒体库及排序 |

### Tier 3 — 全量原生自绘重型能力（网页播放器 / 追更求片 / 个人网盘 302 / Apple TV）

所有重型用户模块均开放标准接口与无头 React Hooks，零 `iframe` 嵌入，可 100% 按自定义门户视觉风格原生自绘：

| 模块 | SDK 命名空间 / Hook | 核心接口 | 说明 |
|---|---|---|---|
| 原生网页播放器 | `client.player` / `WebPlayerClient` / `useWebPlayer()` | `GET /api/auth/me/emby-config` + Play Agent Emby REST（`/Users/{id}/Views`、`/Items`、`/Items/{id}/PlaybackInfo`、`/Videos/{id}/master.m3u8`、`/Sessions/Playing*`） | 自动多线路测速择优、附带 `X-Emby-Token` + `X-YiYi-Web-Player`（`webPlayerProof`）、外挂 `.srt/.ass → .vtt` 转换、同源 `api_key` 防泄露护栏与断点续播 |
| 追更与求片订阅 | `client.subscriptions` / `useSubscriptions()` | `/api/media/subscriptions/me/{overview,search,library-check,season-episodes}`、`POST/DELETE /me`、`/torrents/{parse,}` | TMDB 检索、片库完整性缺集比对、按季求片/洗版、我的订阅与 `.torrent` 种子解析投递 |
| 个人网盘 302 | `client.cloud` / `useCloudPool()` | `/api/media/cloud-pool/me/drivers/**`、`/api/storage/drivers`、`/api/config/play-agent/redirect-drivers`、`/api/storage/{provider}/{flow}/{start,poll,cancel}`、`PUT /api/auth/me/personal-cloud-playback` | 动态驱动表单、9 路二维码/设备码授权 + 光鸭短信登录、目录树选择器；写入自动剥离 `userId`/`ownerUserId` 并按 `secretFields` 白名单过滤凭证 |
| Apple TV 配对 | `client.appletv` / `useAppleTv()` | `/api/config/appletv/{availability,lines}`、`/api/auth/me/appletv/{installations,module}` | 线路查询、Surge / Loon / Shadowrocket / Stash 代理模块 URL 签发与设备解绑 |

---

## 3. `YiYiApiError` 错误模型与标准错误码

SDK 会将后端全部 6 种历史/新版错误 JSON 格式以及反代 HTML 502/503/504 响应统一归一化为 `YiYiApiError` 实例：

```ts
class YiYiApiError extends Error {
  readonly status: number;                  // HTTP 状态码
  readonly code: string | null;             // 机器可读错误码
  readonly retryAfterSeconds: number | null;// 限流/锁定时自动解析 Retry-After 或 retryAfterSeconds
  readonly lockedUntil: string | null;      // 密码锁定截止时间（ISO-8601）
  readonly remainingAttempts: number | null;// MFA 剩余尝试次数
  readonly botUsername: string | null;      // Telegram Bot 用户名
  readonly botUrl: string | null;           // Telegram Bot 直达链接（如 https://t.me/...）
  readonly licenseState: string | null;     // 授权异常状态
}
```

### 常用错误码与处理建议

| `error.code` / 属性 | HTTP | 触发场景 | 建议前端处理 |
|---|---|---|---|
| `ADMIN_USE_OFFICIAL_CONSOLE` (`err.isAdminMustUseOfficialConsole`) | 403 | 管理员在 `BLOCK_ADMIN` 策略下尝试登录自定义门户 | 展示清晰提示并提供跳转 `${apiOrigin}/admin/` 的按钮 |
| `PORTAL_SCOPE_DENIED` (`err.isPortalScopeDenied`) | 403 | `portal_` 令牌访问了非门户自服务或管理接口 | 检查前端代码，切勿在门户中调用后台接口或 `/api/auth/me/mfa/**` |
| `CROSS_ORIGIN_ADMIN_DENIED` (`err.isCrossOriginAdminDenied`) | 403 | 跨域页面请求了管理端接口 | 仅使用门户公开与自服务接口 |
| `ACCOUNT_EXPIRED` (`err.isAccountExpired`) | 403 | 账号已过宽限期 | 若 `bootstrap.auth.registration.enabled`，引导用户使用续期/激活账号流程 |
| `ACCOUNT_DISABLED` (`err.isAccountDisabled`) | 403 | 账号已被禁用 | 展示禁用提示或联系管理员 |
| `MFA_ATTEMPTS_EXCEEDED` (`err.isMfaAttemptsExceeded`) | 429 | MFA 连续错误达上限（5 次） | 重置登录流程回到账号密码输入页 |
| `TELEGRAM_BOT_CHAT_NOT_STARTED` / `TELEGRAM_BOT_BLOCKED` 等 (`err.isTelegramDeliveryError`) | 400 / 429 / 503 | 用户未向 Bot 发送 `/start`、屏蔽了 Bot 或 Bot 暂不可用 | 若存在 `err.botUrl`，渲染按钮引导用户前往 Telegram Bot |
| `LICENSE_*` (`err.isLicenseRestricted`) | 403 | 站点授权未激活或已过期 | 展示站点维护提示，管理员可前往 `/admin/` 处理 |
| HTTP 429 (`err.isRateLimited`) | 429 | 触发接口限流或密码锁定 | 结合 `err.retryAfterSeconds` 或 `err.lockedUntil` 展示倒计时 |

---

## 4. 限流、轮询与幂等规范

1. **接口限流（按 IP 每分钟）**：
   - `/api/auth/login`、`login/redeem`、`google`、`telegram/oauth`、`telegram/miniapp/login`：**15 次/分**
   - `/api/auth/login/approval/status`：**60 次/分**
   - `/api/auth/login/mfa/verify`、注册验证、找回密码请求/校验/重置：**10 次/分**
   - 发送验证码 / `telegram/start`：**5 次/分**
2. **Telegram 2FA 审批轮询（`client.auth.waitForApproval`）**：
   - SDK 强制轮询间隔 **≥ 2000ms**（即使传入更小值也会自动钳制）。
   - 标签页切到后台（`document.visibilityState === "hidden"`）时自动暂停轮询，回到前台立即恢复，避免后台空耗限流额度。
   - 审批状态变为 `APPROVED` 后自动调用幂等的 `POST /api/auth/login/redeem` 换取会话并写入存储。
3. **积分兑换续期幂等（`client.renewal.exchangePoints`）**：
   - SDK 自动生成并缓存客户端 UUID v4 作为 `operationId`。
   - 若请求遇到网络超时或 5xx 异常，再次调用 `exchangePoints()` 会自动复用同一个 `operationId`，避免重复扣分；收到 2xx 或确定性 4xx 响应后自动清空并准备下一次新 UUID。
4. **测速探测（`client.clients.probeServerLatency`）**：
   - 使用 `fetch("${serverUrl}/health?_t=...", { mode: "no-cors", cache: "no-store" })`（默认 4500ms 超时），**不要探测 `/emby/System/Ping`**（避免触发认证或 CORS 报错）。

---

## 5. 客户端安全一键导入规则（`buildSafeImportUrl`）

调用 `client.clients.buildSafeImportUrl(template, { serverUrl, serverName, username, password })` 时：

- 支持模板占位符：`{address}`、`{scheme}`、`{host}`、`{port}`、`{path}`、`{serverName}`、`{username}`、`{password}`，所有参数值均经过 `encodeURIComponent` 编码。
- **严格协议黑名单**：拒绝 `http`、`https`、`javascript`、`data`、`vbscript`、`blob`、`file`、`about`、`ws`、`wss`、`ftp`、`mailto`、`tel`、`sms`、`intent`、`view-source`、`chrome`、`edge`、`firefox`、`safari`、`filesystem`、`smb`、`ssh` 以及任何包含控制字符或空白字符的模板，校验不通过时返回 `null`。
- **黑名单模式注意**：当 `importApps.enabled === true && importApps.mode === "BLACKLIST"` 时，列表中的客户端为**禁用客户端**，请勿为其渲染导入按钮。

---

## 6. 原生网页播放器与个人网盘 302 安全护栏

- **原生网页播放器（`WebPlayerClient`）**：
  - 通过 `GET /api/auth/me/emby-config` 获取 `servers` 与签名凭证 `webPlayerProof`，随后直连 Play Agent Emby REST 协议，请求头自动附加 `X-Emby-Token` 与 `X-YiYi-Web-Player`。
  - `streamUrl()` 仅对与 `baseUrl` 同源的播放地址附加 `api_key`，遇到第三方 302 网盘直链域名时严禁拼接令牌，防止令牌泄露给外部 CDN。
  - `resolveSubtitleUrl()` 自动将 `.srt` / `.ass` 转换为浏览器 `<track>` 原生支持的 WebVTT（`.vtt`）。
  - HTTPS 门户下配合 `isMixedContentUrl()` 拦截/提示 `http://` 播放节点，并要求 Play Agent 外层反代**切勿重复添加 `Access-Control-Allow-Origin`**。
- **个人网盘 302（`client.cloud`）**：
  - 账号写入接口调用 `stripIdentityFields()` 自动剔除 `userId` / `ownerUserId`，归属完全由服务端从 `portal_` 令牌派生。
  - 扫码/短信认证回调凭证经 `pickDeclaredSecrets()` 严格过滤至当前 `authMode.secretFields` 声明集合。

---

## 7. 全部 18 个无头 React Hooks（`@yiyi/portal-sdk/react`）

零 CSS、零 UI 框架绑定，需在应用根部包裹 `<PortalProvider client={portalClient}>`（另提供底层上下文辅助 Hook `usePortalContext()`）：

| Hook | 职责与核心返回值 |
|---|---|
| `usePortalClient()` | 获取当前上下文中的 `PortalClient` 实例 |
| `usePortalBootstrap()` | 加载 `GET /api/portal/v1/bootstrap`：`{ data, loading, error, reload }` |
| `useAuthSession()` | 会话状态与登出：`{ token, user, authenticated, verifying, syncSession, verifySession, logout }` |
| `useLoginFlow(onAuthenticated?)` | 完整登录状态机（密码 / TG 2FA 轮询 / TOTP MFA / Google / TG Widget / TG MiniApp）：`{ stage, submitting, error, approval, approvalStatus, mfaChallenge, loginWithPassword, submitMfa, resendApproval, loginWithGoogle, loginWithTelegramWidget, startTelegramLogin, loginWithTelegramMiniApp, reset }` |
| `useRegisterFlow(onAuthenticated?)` | 邮箱注册、TG 注册、续期激活与账号恢复动作集：`{ submitting, error, clearError, startEmail, verifyEmail, activateExisting, startRecovery, completeRecovery, startTelegram, verifyTelegram, startTelegramRecovery }` |
| `usePasswordResetFlow()` | 4 步找回密码状态机：`{ stage, username, methods, selectedMethod, submitting, error, requestMethods, sendCode, verifyCode, completeReset, reset }` |
| `usePortalOverview()` | 门户聚合概览：`{ overview, loading, error, reload }` |
| `useCheckin()` | 签到日历、验证码加载与提交：`{ calendar, captcha, loading, submitting, error, reload, loadCaptcha, submit }` |
| `useRenewal()` | 续期码兑换与幂等积分兑换：`{ benefits, loading, submitting, error, reload, redeemCode, exchangePoints }` |
| `useClients()` | 授权服务器列表、导入应用目录与延迟测速：`{ embyConfig, importApps, latencies, loading, error, reload, probeLatencies, buildSafeImportUrl }` |
| `useTraffic(period?)` | 周期流量配额与分线路用量：`{ quota, routes, loading, error, reload }` |
| `useWatchAndFavorites(limit?)` | 观影历史、时长汇总与收藏（含截断标识）：`{ history, favorites, summary, loading, error, reload, deleteHistoryItem, removeFavorite }` |
| `useInvitations()` | 邀请设置、剩余配额、邀请码生成与邀请树：`{ settings, info, tree, loading, creating, error, reload, createCode }` |
| `useAccountSecurity()` | 资料、活跃设备、TG 2FA 与媒体库偏好：`{ profile, sessions, security, libraries, loading, busy, error, reload, enableTg2fa, requestDisableTg2fa, requestTelegramRebind, revokeSession, revokeOtherSessions }` |
| `useAppleTv()` | Apple TV 可用性、线路、配对设备与模块签发：`{ available, lines, installations, lastIssued, loading, submitting, error, reload, issueModule, revokeInstallation, buildModuleUrl }` |
| `useSubscriptions()` | 追更与求片订阅及种子上传：`{ overview, loading, submitting, error, reload, search, checkLibrary, getSeasonEpisodes, parseTorrent, submit, withdraw, submitTorrent, withdrawTorrent }` |
| `useCloudPool()` | 个人网盘 302 账号池、动态驱动与扫码/短信认证：`{ groups, drivers, redirectDriverIds, issues, loading, busy, error, reload, createAccount, updateAccount, checkAccount, enableAccount, disableAccount, deleteAccount, listDirectories, getTargetRootPath, listAccountSessions, enablePersonalPlayback, startQrAuth, pollQrAuth, cancelQrAuth, sendGuangyaSms, verifyGuangyaSms, cancelGuangyaSms }` |
| `useWebPlayer(initialServerUrl?)` | 原生网页播放器自动测速连线与线路切换：`{ config, servers, activeServer, latencies, api, loading, error, reconnect, selectServer }` |
