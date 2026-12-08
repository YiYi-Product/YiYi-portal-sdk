export interface YiYiApiErrorInit {
  status: number;
  message: string;
  code?: string | null;
  retryAfterSeconds?: number | null;
  lockedUntil?: string | null;
  remainingAttempts?: number | null;
  botUsername?: string | null;
  botUrl?: string | null;
  licenseState?: string | null;
  raw?: unknown;
}

const TELEGRAM_DELIVERY_CODES = new Set([
  "TELEGRAM_BOT_CHAT_NOT_STARTED",
  "TELEGRAM_BOT_BLOCKED",
  "TELEGRAM_USER_DEACTIVATED",
  "TELEGRAM_RATE_LIMITED",
  "TELEGRAM_BOT_UNAVAILABLE",
  "TELEGRAM_DELIVERY_FAILED",
]);

export class YiYiApiError extends Error {
  public readonly status: number;
  public readonly code: string | null;
  public readonly retryAfterSeconds: number | null;
  public readonly lockedUntil: string | null;
  public readonly remainingAttempts: number | null;
  public readonly botUsername: string | null;
  public readonly botUrl: string | null;
  public readonly licenseState: string | null;
  public readonly raw: unknown;

  constructor(init: YiYiApiErrorInit) {
    super(init.message);
    this.name = "YiYiApiError";
    this.status = init.status;
    this.code = init.code ?? null;
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
    this.lockedUntil = init.lockedUntil ?? null;
    this.remainingAttempts = init.remainingAttempts ?? null;
    this.botUsername = init.botUsername ?? null;
    this.botUrl = init.botUrl ?? null;
    this.licenseState = init.licenseState ?? null;
    this.raw = init.raw;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isAdminMustUseOfficialConsole(): boolean {
    return this.code === "ADMIN_USE_OFFICIAL_CONSOLE";
  }

  get isPortalScopeDenied(): boolean {
    return this.code === "PORTAL_SCOPE_DENIED";
  }

  get isCrossOriginAdminDenied(): boolean {
    return this.code === "CROSS_ORIGIN_ADMIN_DENIED";
  }

  get isLicenseRestricted(): boolean {
    return Boolean(
      (this.code && this.code.startsWith("LICENSE_")) ||
        (this.licenseState && this.licenseState !== "ACTIVE" && this.licenseState !== "GRACE"),
    );
  }

  get isAccountExpired(): boolean {
    return (
      this.code === "ACCOUNT_EXPIRED" ||
      (this.status === 403 && /过期|expired/i.test(this.message))
    );
  }

  get isAccountDisabled(): boolean {
    return (
      this.code === "ACCOUNT_DISABLED" ||
      (this.status === 403 && /禁用|disabled/i.test(this.message))
    );
  }

  get isMfaAttemptsExceeded(): boolean {
    return this.code === "MFA_ATTEMPTS_EXCEEDED";
  }

  get isTelegramDeliveryError(): boolean {
    return Boolean(this.code && TELEGRAM_DELIVERY_CODES.has(this.code));
  }
}

export function parseRetryAfterHeader(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs >= 0 ? secs : null;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const delta = Math.ceil((dateMs - Date.now()) / 1000);
    return delta > 0 ? delta : 0;
  }
  return null;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Normalizes all 6 YiYi backend error payload formats plus plain-text/HTML
 * reverse-proxy gateway errors (502/503/504) into a single YiYiApiError.
 */
export async function parseErrorResponse(
  response: Response,
  fallbackMessage = "Request failed",
): Promise<YiYiApiError> {
  const status = response.status;
  const headerRetryAfter = parseRetryAfterHeader(response.headers.get("Retry-After"));
  const contentType = response.headers.get("Content-Type") ?? "";
  let rawText = "";
  try {
    rawText = await response.text();
  } catch {
    rawText = "";
  }

  let parsed: unknown = null;
  if (rawText.trim().length > 0) {
    if (contentType.includes("json") || rawText.trim().startsWith("{")) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }
  }

  if (isPlainObject(parsed)) {
    const code =
      asNonEmptyString(parsed.code) ??
      (asNonEmptyString(parsed.status) && typeof parsed.status === "string"
        ? asNonEmptyString(parsed.status)
        : null);
    const licenseState =
      parsed.valid === false && typeof parsed.state === "string" ? parsed.state : null;
    const message =
      asNonEmptyString(parsed.message) ??
      asNonEmptyString(parsed.error) ??
      (licenseState ? `License state: ${licenseState}` : null) ??
      fallbackMessage;

    const retryAfterSeconds =
      asFiniteNumber(parsed.retryAfterSeconds) ?? headerRetryAfter;
    const lockedUntil = asNonEmptyString(parsed.lockedUntil);
    const remainingAttempts = asFiniteNumber(parsed.remainingAttempts);
    const botUsername = asNonEmptyString(parsed.botUsername);
    const botUrl = asNonEmptyString(parsed.botUrl);

    return new YiYiApiError({
      status,
      message,
      code,
      retryAfterSeconds,
      lockedUntil,
      remainingAttempts,
      botUsername,
      botUrl,
      licenseState,
      raw: parsed,
    });
  }

  // Plain-text or HTML gateway error (e.g. Nginx 502/503/504)
  const trimmed = rawText.trim();
  const isHtml = /^<!doctype html|^<html/i.test(trimmed);
  let message = fallbackMessage;
  if (trimmed.length > 0 && !isHtml && trimmed.length <= 300) {
    message = trimmed;
  } else if (status === 502 || status === 503 || status === 504) {
    message = `Service temporarily unavailable (${status})`;
  } else if (status === 429) {
    message = "Too many requests, please retry later";
  } else if (response.statusText) {
    message = `${fallbackMessage} (${status} ${response.statusText})`;
  }

  return new YiYiApiError({
    status,
    message,
    code: null,
    retryAfterSeconds: headerRetryAfter,
    raw: trimmed || null,
  });
}
