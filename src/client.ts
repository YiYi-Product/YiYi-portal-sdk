import {
  normalizeCloudAccountSessions,
  normalizeCloudPlaybackIssues,
  normalizeDirectoryEntries,
  normalizeDriverDescriptors,
  normalizeMyDriverAccount,
  normalizeMyDriverAccounts,
  PERSONAL_QR_AUTH_ENDPOINTS,
  stripIdentityFields,
} from "./cloud.js";
import { parseErrorResponse, YiYiApiError } from "./errors.js";
import { createWebPlayerClient, isMixedContentUrl, type WebPlayerClient } from "./player.js";
import { createLocalStorageAdapter } from "./storage.js";
import type {
  ActivityLogPage,
  ActivityLogSummary,
  AppleTvInstallation,
  AppleTvLine,
  AppleTvModuleFormat,
  AppleTvModuleResponse,
  ApprovalSession,
  ApprovalStatusResponse,
  AuthenticatedSession,
  BrandingConfig,
  CheckinCalendarResponse,
  CheckinCaptchaResponse,
  CheckinResponse,
  CloudAccountSession,
  CloudDirectoryEntry,
  CloudPlaybackIssue,
  CloudQrAuthPollResponse,
  CloudQrAuthStartResponse,
  CreateInvitationCodeResponse,
  CreateMyCloudAccountInput,
  DeepLinkParams,
  DriverDescriptor,
  EmbyClientConfig,
  FavoriteEntry,
  FavoritesResult,
  GoogleLoginInput,
  GuangyaSmsSendResponse,
  GuangyaSmsVerifyResponse,
  ImportAppList,
  InvitationSettingsResponse,
  InvitationTreeNode,
  LicenseStatus,
  LoginResult,
  MyDriverAccountView,
  MyDriverAccountsView,
  MyInvitationInfoResponse,
  MySessionRow,
  PasswordResetMethod,
  PendingSecurityActionResponse,
  PersonalQrAuthKind,
  PlayAgentServer,
  PointsExchangeResponse,
  PortalBootstrap,
  PortalOverview,
  PortalSubscriptionOverview,
  PortalUser,
  RedeemRenewalCodeResponse,
  RegistrationStatusResponse,
  RenewalBenefitsResponse,
  RouteQuotaQuery,
  SecurityState,
  ServerLatencyResult,
  SubmitSubscriptionInput,
  SubmitSubscriptionResult,
  SubmitTorrentInput,
  SubscriptionCatalogSearchResponse,
  SubscriptionLibraryCheckResponse,
  SubscriptionSeasonEpisodesResponse,
  TelegramWidgetPayload,
  TokenScope,
  TokenStorage,
  TorrentParseResponse,
  TorrentSubmissionItem,
  TrafficQuotaStatus,
  TrafficRouteUsage,
  TrendingPosterItem,
  UpdateMyCloudAccountInput,
  UserMediaLibraryPreference,
  UserPortalProfile,
  UserSessionInfo,
  WaitForApprovalOptions,
  WatchHistoryItem,
} from "./types.js";

export interface PortalClientOptions {
  /** Base URL of YiYi Media API (default: "" for same-origin / reverse-proxy / hosted bundle). */
  baseUrl?: string;
  /** Pluggable token/user storage adapter (default: localStorage with memory fallback). */
  storage?: TokenStorage;
  /** Custom fetch implementation (useful for tests or SSR). */
  fetch?: typeof globalThis.fetch;
  /** Callback invoked whenever an authenticated API call returns HTTP 401. */
  onUnauthorized?: (error: YiYiApiError) => void;
  /** Callback invoked when an API call returns a license-restricted error. */
  onLicenseRestricted?: (error: YiYiApiError) => void;
  /** Callback invoked whenever the stored session changes (login, redeem, logout, clear). */
  onSessionChange?: (session: AuthenticatedSession | null) => void;
}

export interface SafeImportUrlParams {
  serverUrl: string;
  serverName?: string;
  username?: string;
  password?: string;
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MIN_APPROVAL_POLL_MS = 2000;
const DEFAULT_LATENCY_TIMEOUT_MS = 4500;

const FORBIDDEN_IMPORT_SCHEMES = new Set([
  "http",
  "https",
  "javascript",
  "data",
  "vbscript",
  "blob",
  "file",
  "about",
  "ws",
  "wss",
  "ftp",
  "mailto",
  "tel",
  "sms",
  "intent",
  "view-source",
  "chrome",
  "edge",
  "firefox",
  "safari",
  "filesystem",
  "smb",
  "ssh",
]);

function generateUuidV4(): string {
  if (typeof globalThis !== "undefined" && globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof globalThis !== "undefined" && globalThis.crypto && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function normalizeNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "null") return null;
  return trimmed;
}

function inferTokenScope(token: string, rawScope: unknown): TokenScope {
  if (rawScope === "PORTAL" || rawScope === "CONSOLE" || rawScope === "PLAYBACK") {
    return rawScope;
  }
  if (token.startsWith("portal_") || token.startsWith("pending_portal_")) {
    return "PORTAL";
  }
  if (token.startsWith("player_") || token.startsWith("pending_player_")) {
    return "PLAYBACK";
  }
  return "CONSOLE";
}

function normalizeAuthenticatedSession(raw: Record<string, unknown>): AuthenticatedSession {
  const accessToken = typeof raw.accessToken === "string" ? raw.accessToken : "";
  const idRaw = raw.id ?? raw.userId ?? 0;
  const id = typeof idRaw === "number" ? idRaw : Number(idRaw) || 0;
  const tokenScope = inferTokenScope(accessToken, raw.tokenScope);
  const isPortal = tokenScope === "PORTAL";
  const allowedMenuKeys =
    !isPortal && Array.isArray(raw.allowedMenuKeys)
      ? raw.allowedMenuKeys.filter((k): k is string => typeof k === "string")
      : [];

  const user: PortalUser = {
    id,
    username: typeof raw.username === "string" ? raw.username : "",
    avatarUrl: normalizeNullableString(raw.avatarUrl),
    enabled: raw.enabled === undefined ? true : Boolean(raw.enabled),
    isAdmin: isPortal ? false : Boolean(raw.isAdmin),
    expiresAt: normalizeNullableString(raw.expiresAt),
    tokenScope,
    allowedMenuKeys,
    webPlayerEnabled: Boolean(raw.webPlayerEnabled),
    deviceId: normalizeNullableString(raw.deviceId),
  };

  return { accessToken, user };
}

function normalizeLoginResult(raw: Record<string, unknown>): LoginResult {
  if (raw.pendingApproval === true && typeof raw.approvalId === "string" && typeof raw.approvalSecret === "string") {
    return {
      status: "pending_approval",
      approvalId: raw.approvalId,
      approvalSecret: raw.approvalSecret,
      expiresAt: typeof raw.expiresAt === "string" ? raw.expiresAt : "",
      message: typeof raw.message === "string" ? raw.message : undefined,
    };
  }
  if (typeof raw.mfaTicket === "string" && (raw.mfaRequired === "TOTP" || raw.mfaRequired === "RECOVERY")) {
    return {
      status: "mfa_required",
      mfaRequired: raw.mfaRequired,
      mfaTicket: raw.mfaTicket,
      message: typeof raw.message === "string" ? raw.message : undefined,
    };
  }
  return {
    status: "authenticated",
    ...normalizeAuthenticatedSession(raw),
  };
}

export function buildSafeImportUrl(
  template: string | null | undefined,
  params: SafeImportUrlParams,
): string | null {
  if (!template) return null;
  const trimmed = template.trim();
  if (!trimmed || /[\u0000-\u0020\u007f]/.test(trimmed)) {
    return null;
  }

  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed);
  if (!schemeMatch || !schemeMatch[1]) {
    return null;
  }
  const scheme = schemeMatch[1].toLowerCase();
  if (FORBIDDEN_IMPORT_SCHEMES.has(scheme)) {
    return null;
  }

  let parsedServer: URL;
  try {
    parsedServer = new URL(params.serverUrl);
    if (parsedServer.protocol !== "http:" && parsedServer.protocol !== "https:") {
      return null;
    }
  } catch {
    return null;
  }

  const serverScheme = parsedServer.protocol.replace(/:$/, "");
  const serverPort = parsedServer.port || (serverScheme === "https" ? "443" : "80");
  const serverPath = parsedServer.pathname === "/" ? "" : parsedServer.pathname.replace(/\/+$/, "");

  const replacements: Record<string, string> = {
    address: params.serverUrl,
    scheme: serverScheme,
    host: parsedServer.hostname,
    port: serverPort,
    path: serverPath,
    serverName: params.serverName ?? "",
    username: params.username ?? "",
    password: params.password ?? "",
  };

  const rendered = trimmed.replace(
    /\{(address|scheme|host|port|path|serverName|username|password)\}/g,
    (_, key: string) => encodeURIComponent(replacements[key] ?? ""),
  );

  // Re-validate final scheme and control chars after substitution.
  if (/[\u0000-\u0020\u007f]/.test(rendered)) {
    return null;
  }
  const finalSchemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(rendered);
  if (!finalSchemeMatch || !finalSchemeMatch[1] || FORBIDDEN_IMPORT_SCHEMES.has(finalSchemeMatch[1].toLowerCase())) {
    return null;
  }

  return rendered;
}

export function parseDeepLink(locationLike?: { search?: string; hash?: string }): DeepLinkParams {
  const loc =
    locationLike ??
    (typeof window !== "undefined" ? { search: window.location.search, hash: window.location.hash } : {});

  const searchParams = new URLSearchParams(loc.search ?? "");
  let hashParams = new URLSearchParams();
  const hash = loc.hash ?? "";
  const queryIdx = hash.indexOf("?");
  if (queryIdx >= 0) {
    hashParams = new URLSearchParams(hash.slice(queryIdx + 1));
  }

  const inviteCode =
    normalizeNullableString(hashParams.get("code")) ??
    normalizeNullableString(searchParams.get("code"));
  const tgBindToken =
    normalizeNullableString(hashParams.get("tg_bind")) ??
    normalizeNullableString(searchParams.get("tg_bind"));

  return { inviteCode, tgBindToken };
}

export function buildAppleTvModuleUrl(
  base: string,
  token: string,
  format: AppleTvModuleFormat,
): string {
  const cleanBase = base.replace(/\/+$/, "");
  return `${cleanBase}/apple-tv/v1/i/${encodeURIComponent(token)}/module.${format}`;
}

export function createPortalClient(options: PortalClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? "").replace(/\/+$/, "");
  const storage = options.storage ?? createLocalStorageAdapter();
  const fetchFn: typeof globalThis.fetch =
    options.fetch ??
    ((input, init) => {
      if (typeof globalThis.fetch !== "function") {
        throw new Error("Global fetch is not available; pass a custom fetch to createPortalClient.");
      }
      return globalThis.fetch(input, init);
    });

  let pendingExchangeOperationId: string | null = null;

  function resolveUrl(pathOrUrl: string): string {
    if (!pathOrUrl) return pathOrUrl;
    if (/^(https?:|data:|blob:)/i.test(pathOrUrl)) {
      return pathOrUrl;
    }
    const normalizedPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
    return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
  }

  function persistSession(session: AuthenticatedSession): AuthenticatedSession {
    storage.setToken(session.accessToken);
    storage.setUser(session.user);
    options.onSessionChange?.(session);
    return session;
  }

  function clearSession(): void {
    storage.clear();
    options.onSessionChange?.(null);
  }

  interface RequestOptions {
    method?: string;
    body?: unknown;
    auth?: boolean;
    keepalive?: boolean;
    signal?: AbortSignal;
    formData?: FormData;
  }

  async function rawRequest(path: string, reqOpts: RequestOptions = {}): Promise<Response> {
    const method = reqOpts.method ?? "GET";
    const headers: Record<string, string> = {};

    if (reqOpts.auth !== false) {
      const token = storage.getToken();
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
    }

    let body: BodyInit | undefined;
    if (reqOpts.formData) {
      body = reqOpts.formData;
    } else if (reqOpts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(reqOpts.body);
    }

    const response = await fetchFn(resolveUrl(path), {
      method,
      headers,
      body,
      keepalive: reqOpts.keepalive,
      signal: reqOpts.signal,
    });

    if (!response.ok) {
      const err = await parseErrorResponse(response, `${method} ${path} failed`);
      if (err.isUnauthorized && reqOpts.auth !== false) {
        options.onUnauthorized?.(err);
      }
      if (err.isLicenseRestricted) {
        options.onLicenseRestricted?.(err);
      }
      throw err;
    }

    return response;
  }

  async function requestJson<T>(path: string, reqOpts: RequestOptions = {}): Promise<T> {
    const response = await rawRequest(path, reqOpts);
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    if (!text.trim()) {
      return undefined as T;
    }
    return JSON.parse(text) as T;
  }

  async function requestVoid(path: string, reqOpts: RequestOptions = {}): Promise<void> {
    await rawRequest(path, reqOpts);
  }

  async function bootstrapLegacyFallback(): Promise<PortalBootstrap> {
    const [licenseRes, setupRes, brandingRes, googleRes, tgRes, regRes] = await Promise.allSettled([
      requestJson<LicenseStatus>("/api/license/status", { auth: false }),
      requestJson<{ initialized: boolean }>("/api/auth/setup/status", { auth: false }),
      requestJson<BrandingConfig>("/api/auth/branding", { auth: false }),
      requestJson<{ googleClientId?: string }>("/api/auth/config", { auth: false }),
      requestJson<{ enabled?: boolean; botUsername?: string; botUrl?: string }>("/api/auth/telegram/config", { auth: false }),
      requestJson<RegistrationStatusResponse>("/api/auth/register/status", { auth: false }),
    ]);

    const license: LicenseStatus =
      licenseRes.status === "fulfilled"
        ? licenseRes.value
        : { valid: true, state: "ACTIVE", code: null, message: null };
    const setup =
      setupRes.status === "fulfilled" ? setupRes.value : { initialized: true };
    const branding: BrandingConfig =
      brandingRes.status === "fulfilled"
        ? {
            systemName: brandingRes.value.systemName || "YiYi Media",
            logoUrl: normalizeNullableString(brandingRes.value.logoUrl),
            webPlayerEnabled: Boolean(brandingRes.value.webPlayerEnabled),
          }
        : { systemName: "YiYi Media", logoUrl: null, webPlayerEnabled: false };
    const googleClientId =
      googleRes.status === "fulfilled" ? (googleRes.value.googleClientId ?? "") : "";
    const tg =
      tgRes.status === "fulfilled"
        ? {
            enabled: Boolean(tgRes.value.enabled),
            botUsername: tgRes.value.botUsername ?? "",
            botUrl: tgRes.value.botUrl ?? "",
          }
        : { enabled: false, botUsername: "", botUrl: "" };
    const reg =
      regRes.status === "fulfilled"
        ? {
            enabled: Boolean(regRes.value.registrationEnabled),
            emailEnabled: Boolean(regRes.value.emailRegistrationEnabled),
            requireCode: Boolean(regRes.value.requireCode),
            full: Boolean(regRes.value.registrationFull),
          }
        : { enabled: false, emailEnabled: false, requireCode: false, full: false };

    return {
      contractVersion: "1.0",
      setup,
      license,
      branding,
      auth: {
        password: true,
        google: { enabled: Boolean(googleClientId), clientId: googleClientId },
        telegram: tg,
        registration: reg,
        passwordReset: { methods: [] },
        adminLoginPolicy: "BLOCK_ADMIN",
      },
      portal: {
        mode: "OFFICIAL_DEFAULT",
        externalPortalUrl: "",
        registerUrlTemplate: "",
      },
    };
  }

  async function bootstrap(): Promise<PortalBootstrap> {
    try {
      const data = await requestJson<PortalBootstrap>("/api/portal/v1/bootstrap", { auth: false });
      return {
        ...data,
        branding: {
          ...data.branding,
          logoUrl: normalizeNullableString(data.branding?.logoUrl),
        },
      };
    } catch (error) {
      if (error instanceof YiYiApiError && error.status === 404) {
        return bootstrapLegacyFallback();
      }
      throw error;
    }
  }

  // ── Auth namespace ────────────────────────────────────────────────────────
  const auth = {
    async login(
      username: string,
      password: string,
      opts?: { scope?: "PORTAL" | "CONSOLE" },
    ): Promise<LoginResult> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/login", {
        method: "POST",
        auth: false,
        body: { username, password, scope: opts?.scope ?? "PORTAL" },
      });
      const result = normalizeLoginResult(raw);
      if (result.status === "authenticated") {
        persistSession({ accessToken: result.accessToken, user: result.user });
      }
      return result;
    },

    async checkApprovalStatus(
      approval: Pick<ApprovalSession, "approvalId" | "approvalSecret">,
      signal?: AbortSignal,
    ): Promise<ApprovalStatusResponse> {
      return requestJson<ApprovalStatusResponse>("/api/auth/login/approval/status", {
        method: "POST",
        auth: false,
        signal,
        body: { approvalId: approval.approvalId, approvalSecret: approval.approvalSecret },
      });
    },

    async resendApproval(
      approval: Pick<ApprovalSession, "approvalId" | "approvalSecret">,
    ): Promise<{ resent: boolean }> {
      return requestJson<{ resent: boolean }>(
        `/api/auth/login/approval/${encodeURIComponent(approval.approvalId)}/resend`,
        {
          method: "POST",
          auth: false,
          body: { approvalSecret: approval.approvalSecret },
        },
      );
    },

    async redeemApproval(
      approval: Pick<ApprovalSession, "approvalId" | "approvalSecret">,
      signal?: AbortSignal,
    ): Promise<AuthenticatedSession> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/login/redeem", {
        method: "POST",
        auth: false,
        signal,
        body: { approvalId: approval.approvalId, approvalSecret: approval.approvalSecret },
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    async waitForApproval(
      approval: Pick<ApprovalSession, "approvalId" | "approvalSecret">,
      waitOpts: WaitForApprovalOptions = {},
    ): Promise<AuthenticatedSession> {
      const pollIntervalMs = Math.max(MIN_APPROVAL_POLL_MS, waitOpts.intervalMs ?? MIN_APPROVAL_POLL_MS);
      const signal = waitOpts.signal;

      const waitNextTick = (): Promise<void> =>
        new Promise((resolve, reject) => {
          if (signal?.aborted) {
            reject(new DOMException("Approval polling aborted", "AbortError"));
            return;
          }

          let timer: ReturnType<typeof setTimeout> | null = null;
          const cleanup = () => {
            if (timer !== null) {
              clearTimeout(timer);
              timer = null;
            }
            if (typeof document !== "undefined") {
              document.removeEventListener("visibilitychange", onVisibilityChange);
            }
            signal?.removeEventListener("abort", onAbort);
          };

          const finish = () => {
            cleanup();
            resolve();
          };

          const onAbort = () => {
            cleanup();
            reject(new DOMException("Approval polling aborted", "AbortError"));
          };

          const onVisibilityChange = () => {
            if (typeof document !== "undefined" && document.visibilityState === "visible") {
              finish();
            }
          };

          signal?.addEventListener("abort", onAbort, { once: true });

          if (typeof document !== "undefined" && document.visibilityState === "hidden") {
            document.addEventListener("visibilitychange", onVisibilityChange);
          } else {
            timer = setTimeout(() => {
              if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                document.addEventListener("visibilitychange", onVisibilityChange);
              } else {
                finish();
              }
            }, pollIntervalMs);
          }
        });

      while (true) {
        if (signal?.aborted) {
          throw new DOMException("Approval polling aborted", "AbortError");
        }
        const status = await auth.checkApprovalStatus(approval, signal);
        waitOpts.onStatus?.(status);

        if (status.status === "APPROVED") {
          return auth.redeemApproval(approval, signal);
        }
        if (status.status === "REJECTED" || status.status === "EXPIRED" || status.status === "REVOKED") {
          throw new YiYiApiError({
            status: 401,
            code: `APPROVAL_${status.status}`,
            message:
              status.status === "REJECTED"
                ? "Login approval was rejected in Telegram"
                : status.status === "EXPIRED"
                  ? "Login approval expired, please sign in again"
                  : "Login approval was revoked",
            raw: status,
          });
        }

        await waitNextTick();
      }
    },

    async verifyMfa(mfaTicket: string, code: string): Promise<AuthenticatedSession> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/login/mfa/verify", {
        method: "POST",
        auth: false,
        body: { mfaTicket, code },
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    async loginWithGoogle(input: GoogleLoginInput): Promise<AuthenticatedSession> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/google", {
        method: "POST",
        auth: false,
        body: {
          credential: input.credential,
          ...(input.registrationCode ? { registrationCode: input.registrationCode } : {}),
          scope: input.scope ?? "PORTAL",
        },
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    async loginWithTelegramWidget(payload: TelegramWidgetPayload): Promise<AuthenticatedSession> {
      const body: Record<string, string> = {
        id: String(payload.id),
        auth_date: String(payload.auth_date),
        hash: payload.hash,
        scope: payload.scope ?? "PORTAL",
      };
      if (payload.first_name !== undefined) body.first_name = payload.first_name;
      if (payload.last_name !== undefined) body.last_name = payload.last_name;
      if (payload.username !== undefined) body.username = payload.username;
      if (payload.photo_url !== undefined) body.photo_url = payload.photo_url;

      const raw = await requestJson<Record<string, unknown>>("/api/auth/telegram/oauth", {
        method: "POST",
        auth: false,
        body,
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    async startTelegramLogin(
      telegramId: string,
      opts?: { scope?: "PORTAL" | "CONSOLE" },
    ): Promise<ApprovalSession> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/telegram/start", {
        method: "POST",
        auth: false,
        body: { telegramId: telegramId.trim(), scope: opts?.scope ?? "PORTAL" },
      });
      return {
        approvalId: String(raw.approvalId ?? ""),
        approvalSecret: String(raw.approvalSecret ?? ""),
        expiresAt: String(raw.expiresAt ?? ""),
        message: typeof raw.message === "string" ? raw.message : undefined,
      };
    },

    async loginWithTelegramMiniApp(
      initData?: string,
      opts?: { scope?: "PORTAL" | "CONSOLE" },
    ): Promise<AuthenticatedSession> {
      const resolvedInitData =
        initData ??
        (typeof window !== "undefined"
          ? (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData
          : undefined);
      if (!resolvedInitData || !resolvedInitData.trim()) {
        throw new YiYiApiError({
          status: 400,
          code: "TELEGRAM_INIT_DATA_MISSING",
          message: "Telegram Mini App initData is unavailable",
        });
      }
      const raw = await requestJson<Record<string, unknown>>("/api/auth/telegram/miniapp/login", {
        method: "POST",
        auth: false,
        body: { initData: resolvedInitData, scope: opts?.scope ?? "PORTAL" },
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    async logout(): Promise<void> {
      const token = storage.getToken();
      try {
        if (token) {
          await fetchFn(resolveUrl("/api/auth/me/sessions/current"), {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            keepalive: true,
          });
        }
      } catch {
        // Best-effort server revoke; always clear local credentials.
      } finally {
        clearSession();
      }
    },

    parseDeepLink,
  };

  // ── Registration namespace ────────────────────────────────────────────────
  const register = {
    getStatus(): Promise<RegistrationStatusResponse> {
      return requestJson<RegistrationStatusResponse>("/api/auth/register/status", { auth: false });
    },

    startEmail(input: {
      username: string;
      email: string;
      password: string;
      registrationCode?: string | null;
    }): Promise<void> {
      return requestVoid("/api/auth/register/start", {
        method: "POST",
        auth: false,
        body: input,
      });
    },

    async verifyEmail(input: {
      email: string;
      verifyCode: string;
      scope?: "PORTAL" | "CONSOLE";
    }): Promise<AuthenticatedSession> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/register/verify", {
        method: "POST",
        auth: false,
        body: { ...input, scope: input.scope ?? "PORTAL" },
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    async activateExisting(input: {
      username: string;
      password: string;
      registrationCode: string;
      scope?: "PORTAL" | "CONSOLE";
    }): Promise<AuthenticatedSession> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/register/activate-existing", {
        method: "POST",
        auth: false,
        body: { ...input, scope: input.scope ?? "PORTAL" },
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    startRecovery(input: { method: PasswordResetMethod; identifier: string }): Promise<void> {
      return requestVoid("/api/auth/register/recovery/start", {
        method: "POST",
        auth: false,
        body: input,
      });
    },

    async completeRecovery(input: {
      method: PasswordResetMethod;
      identifier: string;
      verifyCode: string;
      registrationCode?: string;
      scope?: "PORTAL" | "CONSOLE";
    }): Promise<AuthenticatedSession> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/register/recovery/complete", {
        method: "POST",
        auth: false,
        body: { ...input, scope: input.scope ?? "PORTAL" },
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    startTelegram(input: {
      telegramId: string;
      username: string;
      registrationCode?: string;
    }): Promise<{ sent: boolean }> {
      return requestJson<{ sent: boolean }>("/api/auth/telegram/register/start", {
        method: "POST",
        auth: false,
        body: input,
      });
    },

    async verifyTelegram(input: {
      telegramId: string;
      username: string;
      code: string;
      password?: string;
      registrationCode?: string;
      scope?: "PORTAL" | "CONSOLE";
    }): Promise<AuthenticatedSession> {
      const raw = await requestJson<Record<string, unknown>>("/api/auth/telegram/register/verify", {
        method: "POST",
        auth: false,
        body: { ...input, scope: input.scope ?? "PORTAL" },
      });
      return persistSession(normalizeAuthenticatedSession(raw));
    },

    startTelegramRecovery(telegramId: string): Promise<{ sent: boolean }> {
      return requestJson<{ sent: boolean }>("/api/auth/telegram/recovery/start", {
        method: "POST",
        auth: false,
        body: { telegramId: telegramId.trim() },
      });
    },
  };

  // ── Password Reset namespace ──────────────────────────────────────────────
  const passwordReset = {
    requestMethods(username: string): Promise<{ methods: PasswordResetMethod[] }> {
      return requestJson<{ methods: PasswordResetMethod[] }>("/api/auth/password-reset/request", {
        method: "POST",
        auth: false,
        body: { username },
      });
    },

    sendCode(username: string, method: PasswordResetMethod): Promise<{ sent: boolean }> {
      return requestJson<{ sent: boolean }>("/api/auth/password-reset/send-code", {
        method: "POST",
        auth: false,
        body: { username, method },
      });
    },

    verifyCode(username: string, code: string): Promise<{ resetToken: string }> {
      return requestJson<{ resetToken: string }>("/api/auth/password-reset/verify-code", {
        method: "POST",
        auth: false,
        body: { username, code },
      });
    },

    reset(resetToken: string, newPassword: string): Promise<{ success: boolean }> {
      return requestJson<{ success: boolean }>("/api/auth/password-reset/reset", {
        method: "POST",
        auth: false,
        body: { resetToken, newPassword },
      });
    },
  };

  // ── Trending posters ──────────────────────────────────────────────────────
  const trending = {
    async listPosters(limit = 18): Promise<TrendingPosterItem[]> {
      const res = await requestJson<{ items: TrendingPosterItem[] }>(
        `/api/media/public/trending-posters?limit=${encodeURIComponent(String(limit))}`,
        { auth: false },
      );
      return (res.items ?? []).map((item) => ({
        ...item,
        posterUrl: resolveUrl(item.posterUrl),
      }));
    },
  };

  // ── Account / Profile / Me ────────────────────────────────────────────────
  const me = {
    async getOverview(): Promise<PortalOverview> {
      try {
        return await requestJson<PortalOverview>("/api/portal/v1/me/overview");
      } catch (error) {
        if (error instanceof YiYiApiError && error.status === 404) {
          const [profile, trafficRes, checkinRes, inviteRes, appleTvRes, embyRes] = await Promise.all([
            me.getProfile(),
            traffic.getQuota().catch(() => null),
            checkin.getCalendar().catch(() => null),
            invitations.getSettings().catch(() => null),
            appletv.getAvailability().catch(() => ({ available: false })),
            clients.getEmbyConfig().catch(() => null),
          ]);
          return {
            profile,
            trafficQuota: trafficRes,
            checkin: checkinRes,
            invitationSettings: inviteRes,
            appleTvAvailable: Boolean(appleTvRes.available),
            serverCount: embyRes?.servers?.length ?? 0,
          };
        }
        throw error;
      }
    },

    getProfile(): Promise<UserPortalProfile> {
      return requestJson<UserPortalProfile>("/api/auth/me");
    },

    getSessionInfo(): Promise<UserSessionInfo> {
      return requestJson<UserSessionInfo>("/api/auth/me/session-info");
    },

    verifyPassword(password: string): Promise<void> {
      return requestVoid("/api/auth/me/verify-password", {
        method: "POST",
        body: { password },
      });
    },

    changePassword(newPassword: string, oldPassword?: string): Promise<void> {
      return requestVoid("/api/auth/me/password", {
        method: "PUT",
        body: oldPassword !== undefined ? { oldPassword, newPassword } : { newPassword },
      });
    },

    async uploadAvatar(file: File | Blob): Promise<{ avatarUrl: string }> {
      if (file.size > MAX_AVATAR_BYTES) {
        throw new YiYiApiError({
          status: 400,
          code: "AVATAR_TOO_LARGE",
          message: "Avatar file must be 2 MiB or smaller",
        });
      }
      const formData = new FormData();
      formData.append("file", file);
      return requestJson<{ avatarUrl: string }>("/api/auth/me/avatar", {
        method: "POST",
        formData,
      });
    },

    deleteAvatar(): Promise<void> {
      return requestVoid("/api/auth/me/avatar", { method: "DELETE" });
    },
  };

  // ── Sessions ──────────────────────────────────────────────────────────────
  const sessions = {
    list(): Promise<MySessionRow[]> {
      return requestJson<MySessionRow[]>("/api/auth/me/sessions");
    },

    revokeOthers(): Promise<{ revokedCount: number }> {
      return requestJson<{ revokedCount: number }>("/api/auth/me/sessions/others", {
        method: "DELETE",
      });
    },

    revoke(id: number): Promise<{ revoked: boolean }> {
      return requestJson<{ revoked: boolean }>(`/api/auth/me/sessions/${encodeURIComponent(String(id))}`, {
        method: "DELETE",
      });
    },
  };

  // ── Security (TG 2FA) ─────────────────────────────────────────────────────
  const security = {
    getState(): Promise<SecurityState> {
      return requestJson<SecurityState>("/api/auth/me/security");
    },

    enableTg2fa(input: { password?: string; code?: string }): Promise<{ tg2faState: string; effective: boolean }> {
      return requestJson<{ tg2faState: string; effective: boolean }>("/api/auth/me/security/tg2fa", {
        method: "PUT",
        body: { enabled: true, ...input },
      });
    },

    requestDisableTg2fa(input?: { password?: string; code?: string }): Promise<PendingSecurityActionResponse> {
      return requestJson<PendingSecurityActionResponse>("/api/auth/me/security/tg2fa/disable/request", {
        method: "POST",
        body: input ?? {},
      });
    },

    requestTelegramRebind(password: string, telegramUserId: string): Promise<PendingSecurityActionResponse> {
      return requestJson<PendingSecurityActionResponse>("/api/auth/me/security/telegram/rebind", {
        method: "POST",
        body: { password, telegramUserId: telegramUserId.trim() },
      });
    },
  };

  // ── Bindings ──────────────────────────────────────────────────────────────
  const bindings = {
    startEmail(email: string): Promise<{ sent: boolean }> {
      return requestJson<{ sent: boolean }>("/api/auth/me/bind/email/start", {
        method: "POST",
        body: { email },
      });
    },

    verifyEmail(email: string, code: string): Promise<{ bound: boolean }> {
      return requestJson<{ bound: boolean }>("/api/auth/me/bind/email/verify", {
        method: "POST",
        body: { email, code },
      });
    },

    startTelegram(telegramId: string): Promise<{ sent: boolean }> {
      return requestJson<{ sent: boolean }>("/api/auth/me/bind/telegram/start", {
        method: "POST",
        body: { telegramId: telegramId.trim() },
      });
    },

    verifyTelegram(telegramId: string, code: string): Promise<{ bound: boolean }> {
      return requestJson<{ bound: boolean }>("/api/auth/me/bind/telegram/verify", {
        method: "POST",
        body: { telegramId: telegramId.trim(), code },
      });
    },

    startTelegramFromBotLink(token: string): Promise<{ sent: boolean; telegramId: string }> {
      return requestJson<{ sent: boolean; telegramId: string }>("/api/auth/me/bind/telegram/bot/start", {
        method: "POST",
        body: { token: token.trim() },
      });
    },

    verifyTelegramFromBotLink(
      token: string,
      code: string,
    ): Promise<{ bound?: boolean; pending?: boolean; message?: string }> {
      return requestJson<{ bound?: boolean; pending?: boolean; message?: string }>(
        "/api/auth/me/bind/telegram/bot/verify",
        {
          method: "POST",
          body: { token: token.trim(), code: code.trim() },
        },
      );
    },
  };

  // ── Clients ───────────────────────────────────────────────────────────────
  const clients = {
    getEmbyConfig(): Promise<EmbyClientConfig> {
      return requestJson<EmbyClientConfig>("/api/auth/me/emby-config");
    },

    getImportApps(): Promise<ImportAppList> {
      return requestJson<ImportAppList>("/api/config/client-allow/import-apps");
    },

    buildSafeImportUrl,

    async probeServerLatency(
      serverUrl: string,
      timeoutMs = DEFAULT_LATENCY_TIMEOUT_MS,
    ): Promise<ServerLatencyResult> {
      const cleanUrl = serverUrl.replace(/\/+$/, "");
      // Avoid doomed fetch() on HTTP play-agent URLs from HTTPS portals (prevents CSP / Mixed Content errors).
      if (isMixedContentUrl(cleanUrl)) {
        return { reachable: false, latencyMs: null };
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const started = typeof performance !== "undefined" ? performance.now() : Date.now();
      try {
        await fetchFn(`${cleanUrl}/health?_t=${Date.now()}`, {
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });
        const elapsed = Math.round(
          (typeof performance !== "undefined" ? performance.now() : Date.now()) - started,
        );
        return { reachable: true, latencyMs: Math.max(1, elapsed) };
      } catch {
        return { reachable: false, latencyMs: null };
      } finally {
        clearTimeout(timer);
      }
    },
  };

  // ── Check-in ──────────────────────────────────────────────────────────────
  const checkin = {
    getCalendar(year?: number, month?: number): Promise<CheckinCalendarResponse> {
      const params = new URLSearchParams();
      if (year !== undefined) params.set("year", String(year));
      if (month !== undefined) params.set("month", String(month));
      const qs = params.toString();
      return requestJson<CheckinCalendarResponse>(`/api/auth/me/checkin${qs ? `?${qs}` : ""}`);
    },

    getCaptcha(): Promise<CheckinCaptchaResponse> {
      return requestJson<CheckinCaptchaResponse>("/api/auth/me/checkin/captcha");
    },

    submit(captchaToken: string, captchaAnswer: string): Promise<CheckinResponse> {
      return requestJson<CheckinResponse>("/api/auth/me/checkin", {
        method: "POST",
        body: { captchaToken, captchaAnswer },
      });
    },
  };

  // ── Renewal ───────────────────────────────────────────────────────────────
  const renewal = {
    redeemCode(code: string): Promise<RedeemRenewalCodeResponse> {
      return requestJson<RedeemRenewalCodeResponse>("/api/auth/me/renew", {
        method: "POST",
        body: { code: code.trim() },
      });
    },

    getBenefits(): Promise<RenewalBenefitsResponse> {
      return requestJson<RenewalBenefitsResponse>("/api/auth/me/renewal-benefits");
    },

    async exchangePoints(explicitOperationId?: string): Promise<PointsExchangeResponse> {
      const opId = explicitOperationId ?? pendingExchangeOperationId ?? generateUuidV4();
      if (!explicitOperationId) {
        pendingExchangeOperationId = opId;
      }
      try {
        const res = await requestJson<PointsExchangeResponse>("/api/auth/me/renewal-benefits/exchange", {
          method: "POST",
          body: { operationId: opId },
        });
        if (!explicitOperationId) {
          pendingExchangeOperationId = null;
        }
        return res;
      } catch (error) {
        // Clear pending opId on deterministic 4xx client errors; retain across 5xx / network timeouts for safe idempotent retry.
        if (!explicitOperationId && error instanceof YiYiApiError && error.status >= 400 && error.status < 500) {
          pendingExchangeOperationId = null;
        }
        throw error;
      }
    },

    getPendingExchangeOperationId(): string | null {
      return pendingExchangeOperationId;
    },
  };

  // ── Traffic ───────────────────────────────────────────────────────────────
  const traffic = {
    getQuota(): Promise<TrafficQuotaStatus> {
      return requestJson<TrafficQuotaStatus>("/api/auth/me/traffic-quota");
    },

    getRouteUsage(period: "DAY" | "WEEK" | "MONTH" = "MONTH"): Promise<TrafficRouteUsage[]> {
      return requestJson<TrafficRouteUsage[]>(
        `/api/auth/me/traffic/routes?period=${encodeURIComponent(period)}`,
      );
    },

    getRouteQuotasBatch(routes: RouteQuotaQuery[]): Promise<Record<string, TrafficQuotaStatus>> {
      const normalized = routes
        .filter((r) => Boolean(r.scopeKey))
        .map((r) => ({
          scopeType: r.scopeType,
          scopeKey:
            r.scopeType === "MANUAL" ? r.scopeKey.replace(/^manual:/i, "") : r.scopeKey,
        }));
      if (normalized.length === 0) {
        return Promise.resolve({});
      }
      return requestJson<Record<string, TrafficQuotaStatus>>("/api/auth/me/traffic/routes/quotas/batch", {
        method: "POST",
        body: { routes: normalized },
      });
    },

    getServerQuotasBatch(servers: PlayAgentServer[]): Promise<Record<string, TrafficQuotaStatus>> {
      const routes: RouteQuotaQuery[] = [];
      for (const srv of servers) {
        if (!srv.id) continue;
        if (srv.kind === "MANUAL" || srv.id.toLowerCase().startsWith("manual:")) {
          routes.push({ scopeType: "MANUAL", scopeKey: srv.id.replace(/^manual:/i, "") });
        } else {
          routes.push({ scopeType: "NODE", scopeKey: srv.id });
        }
      }
      return traffic.getRouteQuotasBatch(routes);
    },
  };

  // ── Watch & Favorites ─────────────────────────────────────────────────────
  const watch = {
    getHistory(limit?: number): Promise<WatchHistoryItem[]> {
      const qs = limit !== undefined ? `?limit=${encodeURIComponent(String(limit))}` : "";
      return requestJson<WatchHistoryItem[]>(`/api/auth/me/watch-history${qs}`);
    },

    deleteHistory(historyId: number): Promise<void> {
      return requestVoid(`/api/auth/me/watch-history/${encodeURIComponent(String(historyId))}`, {
        method: "DELETE",
      });
    },

    getActivityLog(query?: {
      eventType?: string;
      from?: string;
      to?: string;
      page?: number;
      size?: number;
    }): Promise<ActivityLogPage> {
      const params = new URLSearchParams();
      if (query?.eventType) params.set("eventType", query.eventType);
      if (query?.from) params.set("from", query.from);
      if (query?.to) params.set("to", query.to);
      if (query?.page !== undefined) params.set("page", String(query.page));
      if (query?.size !== undefined) params.set("size", String(query.size));
      const qs = params.toString();
      return requestJson<ActivityLogPage>(`/api/auth/me/activity-log${qs ? `?${qs}` : ""}`);
    },

    getActivitySummary(query?: { from?: string; to?: string }): Promise<ActivityLogSummary> {
      const params = new URLSearchParams();
      if (query?.from) params.set("from", query.from);
      if (query?.to) params.set("to", query.to);
      const qs = params.toString();
      return requestJson<ActivityLogSummary>(`/api/auth/me/activity-log/summary${qs ? `?${qs}` : ""}`);
    },

    async getFavorites(): Promise<FavoritesResult> {
      const response = await rawRequest("/api/auth/me/favorites");
      const limitHeader = response.headers.get("X-Favorites-Limit");
      const parsedLimit = limitHeader !== null && /^\d+$/.test(limitHeader.trim()) ? Number(limitHeader.trim()) : null;
      const items = (await response.json()) as FavoriteEntry[];
      const safeItems = Array.isArray(items) ? items : [];
      return {
        items: safeItems,
        limit: parsedLimit,
        truncated: parsedLimit !== null && safeItems.length >= parsedLimit,
      };
    },

    addFavorite(itemId: string): Promise<void> {
      return requestVoid(`/api/auth/me/favorites/${encodeURIComponent(itemId)}`, { method: "POST" });
    },

    removeFavorite(itemId: string): Promise<void> {
      return requestVoid(`/api/auth/me/favorites/${encodeURIComponent(itemId)}`, { method: "DELETE" });
    },
  };

  // ── Invitations ───────────────────────────────────────────────────────────
  const invitations = {
    getSettings(): Promise<InvitationSettingsResponse> {
      return requestJson<InvitationSettingsResponse>("/api/auth/me/invitations/settings");
    },

    getInfo(): Promise<MyInvitationInfoResponse> {
      return requestJson<MyInvitationInfoResponse>("/api/auth/me/invitations");
    },

    getTree(): Promise<InvitationTreeNode[]> {
      return requestJson<InvitationTreeNode[]>("/api/auth/me/invitations/tree");
    },

    createCode(note?: string | null): Promise<CreateInvitationCodeResponse> {
      return requestJson<CreateInvitationCodeResponse>("/api/auth/me/invitations/codes", {
        method: "POST",
        body: note ? { note } : {},
      });
    },
  };

  // ── Libraries ─────────────────────────────────────────────────────────────
  const libraries = {
    list(): Promise<UserMediaLibraryPreference[]> {
      return requestJson<UserMediaLibraryPreference[]>("/api/auth/me/media-libraries");
    },

    save(
      items: Array<{ mediaLibraryId: number; hidden: boolean; sortOrder?: number | null }>,
    ): Promise<void> {
      return requestVoid("/api/auth/me/media-libraries", {
        method: "PUT",
        body: { libraries: items },
      });
    },
  };

  // ── Apple TV ──────────────────────────────────────────────────────────────
  const appletv = {
    getAvailability(): Promise<{ available: boolean }> {
      return requestJson<{ available: boolean }>("/api/config/appletv/availability");
    },

    getLines(): Promise<{ lines: AppleTvLine[] }> {
      return requestJson<{ lines: AppleTvLine[] }>("/api/config/appletv/lines");
    },

    listInstallations(): Promise<AppleTvInstallation[]> {
      return requestJson<AppleTvInstallation[]>("/api/auth/me/appletv/installations");
    },

    issueModule(input?: { label?: string; lineId?: string }): Promise<AppleTvModuleResponse> {
      return requestJson<AppleTvModuleResponse>("/api/auth/me/appletv/module", {
        method: "POST",
        body: input ?? {},
      });
    },

    revokeInstallation(installationId: number): Promise<void> {
      return requestVoid(`/api/auth/me/appletv/installations/${encodeURIComponent(String(installationId))}`, {
        method: "DELETE",
      });
    },

    buildModuleUrl: buildAppleTvModuleUrl,
  };

  // ── Subscriptions & Torrent Requests ──────────────────────────────────────
  const subscriptions = {
    getOverview(): Promise<PortalSubscriptionOverview> {
      return requestJson<PortalSubscriptionOverview>("/api/media/subscriptions/me/overview");
    },

    search(query: string, mediaType?: "ALL" | "MOVIE" | "TV"): Promise<SubscriptionCatalogSearchResponse> {
      const params = new URLSearchParams({ query: query.trim() });
      if (mediaType && mediaType !== "ALL") params.set("mediaType", mediaType);
      return requestJson<SubscriptionCatalogSearchResponse>(
        `/api/media/subscriptions/me/search?${params.toString()}`,
      );
    },

    checkLibrary(
      mediaType: "MOVIE" | "TV",
      tmdbId: number,
    ): Promise<SubscriptionLibraryCheckResponse> {
      const params = new URLSearchParams({ mediaType, tmdbId: String(tmdbId) });
      return requestJson<SubscriptionLibraryCheckResponse>(
        `/api/media/subscriptions/me/library-check?${params.toString()}`,
      );
    },

    getSeasonEpisodes(
      tmdbId: number,
      seasonNumber: number,
    ): Promise<SubscriptionSeasonEpisodesResponse> {
      const params = new URLSearchParams({
        tmdbId: String(tmdbId),
        seasonNumber: String(seasonNumber),
      });
      return requestJson<SubscriptionSeasonEpisodesResponse>(
        `/api/media/subscriptions/me/season-episodes?${params.toString()}`,
      );
    },

    submit(input: SubmitSubscriptionInput): Promise<SubmitSubscriptionResult> {
      return requestJson<SubmitSubscriptionResult>("/api/media/subscriptions/me", {
        method: "POST",
        body: input,
      });
    },

    withdraw(id: number): Promise<void> {
      return requestVoid(`/api/media/subscriptions/me/${encodeURIComponent(String(id))}`, {
        method: "DELETE",
      });
    },

    parseTorrent(file: File): Promise<TorrentParseResponse> {
      const form = new FormData();
      form.append("file", file);
      return requestJson<TorrentParseResponse>("/api/media/subscriptions/me/torrents/parse", {
        method: "POST",
        formData: form,
      });
    },

    submitTorrent(input: SubmitTorrentInput): Promise<TorrentSubmissionItem> {
      const form = new FormData();
      form.append("file", input.file);
      form.append("mediaType", input.mediaType);
      form.append("tmdbId", String(input.tmdbId));
      if (input.mediaType === "TV" && input.seasonNumber && input.seasonNumber > 0) {
        form.append("seasonNumber", String(input.seasonNumber));
      }
      if (input.mediaType === "TV" && input.episodes?.length) {
        for (const ep of input.episodes) {
          form.append("episodes", String(ep));
        }
      }
      if (input.mediaType === "TV" && input.wholeSeason !== undefined) {
        form.append("wholeSeason", String(input.wholeSeason));
      }
      if (input.requestIntent) form.append("requestIntent", input.requestIntent);
      if (input.note?.trim()) form.append("note", input.note.trim());
      return requestJson<TorrentSubmissionItem>("/api/media/subscriptions/me/torrents", {
        method: "POST",
        formData: form,
      });
    },

    withdrawTorrent(id: number): Promise<void> {
      return requestVoid(`/api/media/subscriptions/me/torrents/${encodeURIComponent(String(id))}`, {
        method: "DELETE",
      });
    },
  };

  // ── Personal Cloud Pool (302) & Storage Auth Flows ────────────────────────
  const cloud = {
    async getRedirectDrivers(): Promise<string[]> {
      const raw = await requestJson<unknown>("/api/config/play-agent/redirect-drivers");
      if (Array.isArray(raw)) {
        return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
      }
      if (raw && typeof raw === "object") {
        const rec = raw as Record<string, unknown>;
        const arr = rec.driverIds ?? rec.drivers ?? rec.items;
        if (Array.isArray(arr)) {
          return arr.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
        }
      }
      return [];
    },

    async getStorageDrivers(): Promise<DriverDescriptor[]> {
      const raw = await requestJson<unknown>("/api/storage/drivers");
      return normalizeDriverDescriptors(raw);
    },

    async listMyDrivers(): Promise<MyDriverAccountsView[]> {
      const raw = await requestJson<unknown>("/api/media/cloud-pool/me/drivers");
      const groups = normalizeMyDriverAccounts(raw);
      if (groups === null) {
        throw new YiYiApiError({
          status: 500,
          code: "INVALID_CLOUD_DRIVERS_RESPONSE",
          message: "读取我的网盘账号失败：服务端返回格式无法识别",
          raw,
        });
      }
      return groups;
    },

    async getPlaybackIssues(): Promise<CloudPlaybackIssue[]> {
      const raw = await requestJson<unknown>("/api/media/cloud-pool/me/drivers/playback-issues");
      return normalizeCloudPlaybackIssues(raw);
    },

    async createAccount(
      driverId: string,
      input: CreateMyCloudAccountInput,
    ): Promise<MyDriverAccountView> {
      const { asDefault, ...rest } = input;
      const base = `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts`;
      const path = asDefault ? `${base}?asDefault=true` : base;
      const raw = await requestJson<unknown>(path, {
        method: "POST",
        body: stripIdentityFields(rest),
      });
      const view = normalizeMyDriverAccount(raw, driverId);
      if (!view) {
        throw new YiYiApiError({
          status: 500,
          code: "EMPTY_ACCOUNT_RESPONSE",
          message: "添加账号已提交，但服务端未返回账号信息，请刷新确认",
          raw,
        });
      }
      return view;
    },

    async updateAccount(
      driverId: string,
      assetId: number | string,
      input: UpdateMyCloudAccountInput,
    ): Promise<MyDriverAccountView> {
      const raw = await requestJson<unknown>(
        `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts/${encodeURIComponent(String(assetId))}`,
        {
          method: "PUT",
          body: stripIdentityFields(input),
        },
      );
      const view = normalizeMyDriverAccount(raw, driverId);
      if (!view) {
        throw new YiYiApiError({
          status: 500,
          code: "EMPTY_ACCOUNT_RESPONSE",
          message: "更新账号已提交，但服务端未返回账号信息，请刷新确认",
          raw,
        });
      }
      return view;
    },

    async checkAccount(
      driverId: string,
      assetId: number | string,
    ): Promise<MyDriverAccountView | null> {
      const res = await rawRequest(
        `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts/${encodeURIComponent(String(assetId))}/check`,
        { method: "POST", body: {} },
      );
      const text = await res.text();
      if (!text.trim()) return null;
      try {
        return normalizeMyDriverAccount(JSON.parse(text), driverId);
      } catch {
        return null;
      }
    },

    enableAccount(driverId: string, assetId: number | string): Promise<void> {
      return requestVoid(
        `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts/${encodeURIComponent(String(assetId))}/enable`,
        { method: "POST", body: {} },
      );
    },

    disableAccount(driverId: string, assetId: number | string): Promise<void> {
      return requestVoid(
        `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts/${encodeURIComponent(String(assetId))}/disable`,
        { method: "POST", body: {} },
      );
    },

    deleteAccount(driverId: string, assetId: number | string): Promise<void> {
      return requestVoid(
        `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts/${encodeURIComponent(String(assetId))}`,
        { method: "DELETE" },
      );
    },

    async listDirectories(
      driverId: string,
      assetId: number | string,
      path: string,
    ): Promise<CloudDirectoryEntry[]> {
      const raw = await requestJson<unknown>(
        `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts/${encodeURIComponent(String(assetId))}/directories?path=${encodeURIComponent(path)}`,
      );
      const entries = normalizeDirectoryEntries(raw);
      if (entries === null) {
        throw new YiYiApiError({
          status: 500,
          code: "INVALID_DIRECTORIES_RESPONSE",
          message: "读取目录失败：服务端未返回可识别的目录列表",
          raw,
        });
      }
      return entries;
    },

    async getTargetRootPath(driverId: string, assetId: number | string): Promise<string> {
      const body = await requestJson<{ path?: unknown }>(
        `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts/${encodeURIComponent(String(assetId))}/target-root-path`,
      );
      return typeof body.path === "string" && body.path.startsWith("/") ? body.path : "";
    },

    async listAccountSessions(
      driverId: string,
      assetId: number | string,
      size = 100,
    ): Promise<CloudAccountSession[]> {
      const raw = await requestJson<unknown>(
        `/api/media/cloud-pool/me/drivers/${encodeURIComponent(driverId)}/accounts/${encodeURIComponent(String(assetId))}/sessions?size=${encodeURIComponent(String(size))}`,
      );
      return normalizeCloudAccountSessions(raw);
    },

    enablePersonalPlayback(): Promise<void> {
      return requestVoid("/api/auth/me/personal-cloud-playback", { method: "PUT" });
    },

    startQrAuth(
      kind: PersonalQrAuthKind,
      body: Record<string, unknown> = {},
    ): Promise<CloudQrAuthStartResponse> {
      return requestJson<CloudQrAuthStartResponse>(PERSONAL_QR_AUTH_ENDPOINTS[kind].start, {
        method: "POST",
        body,
      });
    },

    pollQrAuth(kind: PersonalQrAuthKind, sessionId: string): Promise<CloudQrAuthPollResponse> {
      return requestJson<CloudQrAuthPollResponse>(PERSONAL_QR_AUTH_ENDPOINTS[kind].poll, {
        method: "POST",
        body: { sessionId },
      });
    },

    async cancelQrAuth(kind: PersonalQrAuthKind, sessionId: string): Promise<void> {
      try {
        await requestVoid(PERSONAL_QR_AUTH_ENDPOINTS[kind].cancel, {
          method: "POST",
          body: { sessionId },
        });
      } catch (err) {
        if (err instanceof YiYiApiError && err.status === 404) return;
        throw err;
      }
    },

    sendGuangyaSms(phone: string, clientId = ""): Promise<GuangyaSmsSendResponse> {
      return requestJson<GuangyaSmsSendResponse>("/api/storage/guangya/sms-auth/send", {
        method: "POST",
        body: { phone, clientId },
      });
    },

    verifyGuangyaSms(sessionId: string, code: string): Promise<GuangyaSmsVerifyResponse> {
      return requestJson<GuangyaSmsVerifyResponse>("/api/storage/guangya/sms-auth/verify", {
        method: "POST",
        body: { sessionId, code },
      });
    },

    async cancelGuangyaSms(sessionId: string): Promise<void> {
      try {
        await requestVoid("/api/storage/guangya/sms-auth/cancel", {
          method: "POST",
          body: { sessionId },
        });
      } catch (err) {
        if (err instanceof YiYiApiError && err.status === 404) return;
        throw err;
      }
    },
  };

  // ── Native Web Player (Play Agent / Emby Protocol) ────────────────────────
  const player = {
    createClient(
      serverUrl: string,
      opts?: { userId?: string | number; webPlayerProof?: string | null; token?: string },
    ): WebPlayerClient {
      const token = opts?.token ?? storage.getToken();
      if (!token) {
        throw new YiYiApiError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "登录已过期，请重新登录",
        });
      }
      const userId = opts?.userId ?? storage.getUser()?.id ?? "";
      return createWebPlayerClient({
        baseUrl: serverUrl,
        token,
        userId,
        webPlayerProof: opts?.webPlayerProof ?? null,
        fetch: fetchFn,
      });
    },

    async connect(preferredServerUrl?: string): Promise<{
      config: EmbyClientConfig;
      servers: PlayAgentServer[];
      activeServer: PlayAgentServer | null;
      latencies: Record<string, ServerLatencyResult>;
      api: WebPlayerClient | null;
    }> {
      const config = await clients.getEmbyConfig();
      const servers = config.servers ?? [];
      const latencyEntries = await Promise.all(
        servers.map(async (srv) => {
          const result = await clients.probeServerLatency(srv.url, 2_000);
          return [srv.url, result] as const;
        }),
      );
      const latencies = Object.fromEntries(latencyEntries);
      const preferred = preferredServerUrl
        ? servers.find((s) => s.url === preferredServerUrl) ?? null
        : null;
      const ranked = [...servers].sort((a, b) => {
        const la = latencies[a.url];
        const lb = latencies[b.url];
        if (Boolean(la?.reachable) !== Boolean(lb?.reachable)) {
          return la?.reachable ? -1 : 1;
        }
        const mixA = isMixedContentUrl(a.url);
        const mixB = isMixedContentUrl(b.url);
        if (mixA !== mixB) {
          return mixA ? 1 : -1;
        }
        return (la?.latencyMs ?? Number.MAX_SAFE_INTEGER) - (lb?.latencyMs ?? Number.MAX_SAFE_INTEGER);
      });
      const activeServer = preferred ?? ranked[0] ?? null;
      const token = storage.getToken();
      const userId = storage.getUser()?.id;
      const api =
        activeServer && token && userId != null
          ? createWebPlayerClient({
              baseUrl: activeServer.url,
              token,
              userId,
              webPlayerProof: config.webPlayerProof,
              fetch: fetchFn,
            })
          : null;
      return { config, servers, activeServer, latencies, api };
    },
  };

  return {
    baseUrl,
    resolveUrl,
    getToken: () => storage.getToken(),
    getUser: () => storage.getUser(),
    clearSession,
    bootstrap,
    auth,
    register,
    passwordReset,
    trending,
    me,
    sessions,
    security,
    bindings,
    clients,
    checkin,
    renewal,
    traffic,
    watch,
    invitations,
    libraries,
    appletv,
    subscriptions,
    cloud,
    player,
  };
}

export type PortalClient = ReturnType<typeof createPortalClient>;
