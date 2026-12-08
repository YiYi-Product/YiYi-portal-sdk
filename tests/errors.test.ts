import { describe, expect, it } from "vitest";
import { parseErrorResponse, parseRetryAfterHeader, YiYiApiError } from "../src/errors.js";

function makeJsonResponse(body: unknown, status: number, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("YiYiApiError & parseErrorResponse", () => {
  it("normalizes canonical code + message errors including ADMIN_USE_OFFICIAL_CONSOLE", async () => {
    const err = await parseErrorResponse(
      makeJsonResponse(
        { code: "ADMIN_USE_OFFICIAL_CONSOLE", message: "管理员请使用官方管理后台入口 /admin/ 登录" },
        403,
      ),
    );
    expect(err).toBeInstanceOf(YiYiApiError);
    expect(err.status).toBe(403);
    expect(err.code).toBe("ADMIN_USE_OFFICIAL_CONSOLE");
    expect(err.isAdminMustUseOfficialConsole).toBe(true);
    expect(err.isPortalScopeDenied).toBe(false);
  });

  it("normalizes Spring Boot lockout errors with Retry-After and lockedUntil", async () => {
    const err = await parseErrorResponse(
      makeJsonResponse(
        {
          timestamp: "2026-12-07T00:00:00Z",
          status: 429,
          error: "Too Many Requests",
          message: "尝试过于频繁",
          retryAfterSeconds: 45,
          lockedUntil: "2026-12-07T00:15:00Z",
        },
        429,
        { "Retry-After": "45" },
      ),
    );
    expect(err.isRateLimited).toBe(true);
    expect(err.retryAfterSeconds).toBe(45);
    expect(err.lockedUntil).toBe("2026-12-07T00:15:00Z");
  });

  it("normalizes Telegram Bot delivery errors with botUsername & botUrl", async () => {
    const err = await parseErrorResponse(
      makeJsonResponse(
        {
          code: "TELEGRAM_BOT_CHAT_NOT_STARTED",
          message: "请先向机器人发送 /start",
          botUsername: "yiyi_bot",
          botUrl: "https://t.me/yiyi_bot",
        },
        400,
      ),
    );
    expect(err.isTelegramDeliveryError).toBe(true);
    expect(err.botUsername).toBe("yiyi_bot");
    expect(err.botUrl).toBe("https://t.me/yiyi_bot");
  });

  it("normalizes MFA attempt errors with remainingAttempts", async () => {
    const err = await parseErrorResponse(
      makeJsonResponse(
        { code: "MFA_ATTEMPTS_EXCEEDED", message: "MFA attempts exceeded", remainingAttempts: 0 },
        429,
      ),
    );
    expect(err.isMfaAttemptsExceeded).toBe(true);
    expect(err.remainingAttempts).toBe(0);
    expect(err.isRateLimited).toBe(true);
  });

  it("normalizes LicenseStatusJson errors", async () => {
    const err = await parseErrorResponse(
      makeJsonResponse(
        { valid: false, state: "EXPIRED", code: "LICENSE_EXPIRED", message: "授权已过期" },
        403,
      ),
    );
    expect(err.isLicenseRestricted).toBe(true);
    expect(err.licenseState).toBe("EXPIRED");
  });

  it("detects PORTAL_SCOPE_DENIED, CROSS_ORIGIN_ADMIN_DENIED, ACCOUNT_EXPIRED, ACCOUNT_DISABLED", async () => {
    const scopeErr = await parseErrorResponse(
      makeJsonResponse({ code: "PORTAL_SCOPE_DENIED", message: "denied" }, 403),
    );
    expect(scopeErr.isPortalScopeDenied).toBe(true);

    const corsAdminErr = await parseErrorResponse(
      makeJsonResponse({ code: "CROSS_ORIGIN_ADMIN_DENIED", message: "denied" }, 403),
    );
    expect(corsAdminErr.isCrossOriginAdminDenied).toBe(true);

    const expiredErr = await parseErrorResponse(
      makeJsonResponse({ message: "用户账号已过期" }, 403),
    );
    expect(expiredErr.isAccountExpired).toBe(true);

    const disabledErr = await parseErrorResponse(
      makeJsonResponse({ code: "ACCOUNT_DISABLED", message: "disabled" }, 403),
    );
    expect(disabledErr.isAccountDisabled).toBe(true);
  });

  it("absorbs HTML 502 reverse-proxy responses cleanly without dumping HTML", async () => {
    const err = await parseErrorResponse(
      new Response("<!DOCTYPE html><html><body>502 Bad Gateway</body></html>", {
        status: 502,
        headers: { "Content-Type": "text/html", "Retry-After": "12" },
      }),
    );
    expect(err.status).toBe(502);
    expect(err.message).toContain("502");
    expect(err.message).not.toContain("<html>");
    expect(err.retryAfterSeconds).toBe(12);
  });

  it("parses Retry-After numeric seconds and HTTP-date", () => {
    expect(parseRetryAfterHeader("30")).toBe(30);
    const futureDate = new Date(Date.now() + 20_000).toUTCString();
    const parsed = parseRetryAfterHeader(futureDate);
    expect(parsed).not.toBeNull();
    expect(parsed!).toBeGreaterThanOrEqual(15);
    expect(parsed!).toBeLessThanOrEqual(25);
  });
});
