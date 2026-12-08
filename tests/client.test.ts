import { describe, expect, it, vi } from "vitest";
import {
  buildAppleTvModuleUrl,
  buildSafeImportUrl,
  createMemoryStorageAdapter,
  createPortalClient,
  parseDeepLink,
  YiYiApiError,
} from "../src/index.js";

function jsonResp(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("createPortalClient core behaviors", () => {
  it("sends scope: PORTAL on password login and uses Authorization: Bearer (never X-Admin-Token)", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, init });
      if (url.endsWith("/api/auth/login")) {
        return jsonResp({
          userId: 42,
          username: "alice",
          avatarUrl: "",
          expiresAt: "null",
          isAdmin: true, // must be clamped to false when portal_ token
          accessToken: "portal_0123456789abcdef0123456789abcdef",
          webPlayerEnabled: true,
        });
      }
      if (url.endsWith("/api/auth/me")) {
        return jsonResp({ id: 42, username: "alice", enabled: true });
      }
      return new Response(null, { status: 404 });
    });

    const storage = createMemoryStorageAdapter();
    const client = createPortalClient({
      baseUrl: "https://media.example.com/",
      storage,
      fetch: mockFetch as unknown as typeof fetch,
    });

    const res = await client.auth.login("alice", "secret");
    expect(res.status).toBe("authenticated");
    if (res.status === "authenticated") {
      expect(res.user.id).toBe(42);
      expect(res.user.avatarUrl).toBeNull();
      expect(res.user.expiresAt).toBeNull();
      expect(res.user.isAdmin).toBe(false);
      expect(res.user.tokenScope).toBe("PORTAL");
      expect(res.user.allowedMenuKeys).toEqual([]);
    }

    const loginBody = JSON.parse(String(calls[0]?.init?.body));
    expect(loginBody).toEqual({ username: "alice", password: "secret", scope: "PORTAL" });

    await client.me.getProfile();
    const headers = calls[1]?.init?.headers as Record<string, string>;
    expect(headers["Authorization"]).toBe("Bearer portal_0123456789abcdef0123456789abcdef");
    expect(headers["X-Admin-Token"]).toBeUndefined();
    expect(headers["X-Portal-Token"]).toBeUndefined();
  });

  it("handles 3-way login responses (pending_approval and mfa_required)", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResp({
          pendingApproval: true,
          approvalId: "appr_1",
          approvalSecret: "sec_1",
          expiresAt: "2026-12-07T01:00:00Z",
        }),
      )
      .mockResolvedValueOnce(
        jsonResp({
          mfaRequired: "TOTP",
          mfaTicket: "mfa_123",
        }),
      );

    const client = createPortalClient({
      storage: createMemoryStorageAdapter(),
      fetch: mockFetch as unknown as typeof fetch,
    });

    const tgResult = await client.auth.login("alice", "pw");
    expect(tgResult.status).toBe("pending_approval");
    if (tgResult.status === "pending_approval") {
      expect(tgResult.approvalId).toBe("appr_1");
    }

    const mfaResult = await client.auth.login("bob", "pw");
    expect(mfaResult.status).toBe("mfa_required");
    if (mfaResult.status === "mfa_required") {
      expect(mfaResult.mfaRequired).toBe("TOTP");
      expect(mfaResult.mfaTicket).toBe("mfa_123");
    }
  });

  it("falls back to legacy 6 bootstrap calls when /api/portal/v1/bootstrap returns 404", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/portal/v1/bootstrap") return jsonResp({ message: "Not Found" }, 404);
      if (url === "/api/license/status") return jsonResp({ valid: true, state: "ACTIVE", code: null, message: null });
      if (url === "/api/auth/setup/status") return jsonResp({ initialized: true });
      if (url === "/api/auth/branding") return jsonResp({ systemName: "Legacy Cinema", logoUrl: "/logo.png", webPlayerEnabled: true });
      if (url === "/api/auth/config") return jsonResp({ googleClientId: "g-client-123" });
      if (url === "/api/auth/telegram/config") return jsonResp({ enabled: true, botUsername: "cinema_bot", botUrl: "https://t.me/cinema_bot" });
      if (url === "/api/auth/register/status") {
        return jsonResp({ registrationEnabled: true, emailRegistrationEnabled: true, requireCode: true, registrationFull: false });
      }
      return new Response(null, { status: 404 });
    });

    const client = createPortalClient({
      storage: createMemoryStorageAdapter(),
      fetch: mockFetch as unknown as typeof fetch,
    });

    const boot = await client.bootstrap();
    expect(boot.branding.systemName).toBe("Legacy Cinema");
    expect(boot.auth.google).toEqual({ enabled: true, clientId: "g-client-123" });
    expect(boot.auth.telegram.botUsername).toBe("cinema_bot");
    expect(boot.auth.registration).toEqual({
      enabled: true,
      emailEnabled: true,
      requireCode: true,
      full: false,
    });
  });

  it("waitForApproval enforces >=2000ms poll interval and redeems idempotently on APPROVED", async () => {
    vi.useFakeTimers();
    try {
      let statusCalls = 0;
      const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/auth/login/approval/status") {
          statusCalls += 1;
          return jsonResp({
            status: statusCalls >= 2 ? "APPROVED" : "PENDING",
            expiresAt: "2026-12-07T02:00:00Z",
            promoted: false,
          });
        }
        if (url === "/api/auth/login/redeem") {
          return jsonResp({
            id: 7,
            username: "tguser",
            isAdmin: false,
            accessToken: "portal_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            tokenScope: "PORTAL",
          });
        }
        return new Response(null, { status: 404 });
      });

      const client = createPortalClient({
        storage: createMemoryStorageAdapter(),
        fetch: mockFetch as unknown as typeof fetch,
      });

      const promise = client.auth.waitForApproval(
        { approvalId: "a1", approvalSecret: "s1" },
        { intervalMs: 500 }, // clamped up to 2000ms
      );

      await vi.advanceTimersByTimeAsync(1500);
      expect(statusCalls).toBe(1); // clamped, must NOT have polled again at 500ms

      await vi.advanceTimersByTimeAsync(600);
      const session = await promise;
      expect(statusCalls).toBe(2);
      expect(session.user.username).toBe("tguser");
      expect(client.getToken()).toBe("portal_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
    } finally {
      vi.useRealTimers();
    }
  });

  it("logs out with POST /api/auth/me/sessions/current keepalive:true and clears storage even on error", async () => {
    const mockFetch = vi.fn().mockRejectedValueOnce(new Error("offline"));
    const storage = createMemoryStorageAdapter();
    storage.setToken("portal_11111111111111111111111111111111");

    const onSessionChange = vi.fn();
    const client = createPortalClient({
      storage,
      fetch: mockFetch as unknown as typeof fetch,
      onSessionChange,
    });

    await client.auth.logout();
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/auth/me/sessions/current",
      expect.objectContaining({ method: "POST", keepalive: true }),
    );
    expect(client.getToken()).toBeNull();
    expect(onSessionChange).toHaveBeenCalledWith(null);
  });

  it("reuses client operationId UUID on transient 5xx retry and resets after 2xx or 4xx", async () => {
    const seenOpIds: string[] = [];
    let attempt = 0;
    const mockFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { operationId: string };
      seenOpIds.push(body.operationId);
      attempt += 1;
      if (attempt === 1) {
        return jsonResp({ message: "Gateway Timeout" }, 504);
      }
      if (attempt === 2) {
        return jsonResp({
          expiresAt: "2027-01-01T00:00:00Z",
          pointsCost: 100,
          durationDays: 30,
          balance: 50,
        });
      }
      return jsonResp({ message: "Insufficient points" }, 400);
    });

    const storage = createMemoryStorageAdapter();
    storage.setToken("portal_22222222222222222222222222222222");
    const client = createPortalClient({ storage, fetch: mockFetch as unknown as typeof fetch });

    await expect(client.renewal.exchangePoints()).rejects.toBeInstanceOf(YiYiApiError);
    expect(client.renewal.getPendingExchangeOperationId()).toBe(seenOpIds[0]);

    const ok = await client.renewal.exchangePoints();
    expect(ok.durationDays).toBe(30);
    expect(seenOpIds[1]).toBe(seenOpIds[0]); // reused same UUID!
    expect(client.renewal.getPendingExchangeOperationId()).toBeNull();

    // Next attempt generates a fresh UUID and clears on 400
    await expect(client.renewal.exchangePoints()).rejects.toBeInstanceOf(YiYiApiError);
    expect(seenOpIds[2]).not.toBe(seenOpIds[0]);
    expect(client.renewal.getPendingExchangeOperationId()).toBeNull();
  });

  it("strips manual: prefix for MANUAL routes in traffic.getRouteQuotasBatch", async () => {
    let sentBody: unknown = null;
    const mockFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      sentBody = JSON.parse(String(init?.body));
      return jsonResp({});
    });
    const client = createPortalClient({
      storage: createMemoryStorageAdapter(),
      fetch: mockFetch as unknown as typeof fetch,
    });

    await client.traffic.getServerQuotasBatch([
      { id: "node-1", kind: "NODE", name: "HK", url: "https://hk.example.com", status: "ONLINE", remark: null },
      { id: "manual:3", kind: "MANUAL", name: "CDN", url: "https://cdn.example.com", status: null, remark: null },
    ]);

    expect(sentBody).toEqual({
      routes: [
        { scopeType: "NODE", scopeKey: "node-1" },
        { scopeType: "MANUAL", scopeKey: "3" },
      ],
    });
  });

  it("parses X-Favorites-Limit header in watch.getFavorites", async () => {
    const mockFetch = vi.fn(async () =>
      jsonResp(
        [
          { itemId: "1", title: "Movie A", posterUrl: null, tmdbId: 1, mediaType: "Movie", releaseDate: null, playable: true },
          { itemId: "2", title: "Movie B", posterUrl: null, tmdbId: 2, mediaType: "Movie", releaseDate: null, playable: true },
        ],
        200,
        { "X-Favorites-Limit": "2" },
      ),
    );
    const client = createPortalClient({
      storage: createMemoryStorageAdapter(),
      fetch: mockFetch as unknown as typeof fetch,
    });

    const favs = await client.watch.getFavorites();
    expect(favs.items).toHaveLength(2);
    expect(favs.limit).toBe(2);
    expect(favs.truncated).toBe(true);
  });

  it("probes server latency via /health with no-cors (never /emby/System/Ping)", async () => {
    const mockFetch = vi.fn(async () => new Response(null, { status: 200 }));
    const client = createPortalClient({
      storage: createMemoryStorageAdapter(),
      fetch: mockFetch as unknown as typeof fetch,
    });

    const res = await client.clients.probeServerLatency("https://play.example.com/");
    expect(res.reachable).toBe(true);
    expect(res.latencyMs).toBeGreaterThanOrEqual(1);
    const [url, init] = mockFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/play\.example\.com\/health\?_t=\d+$/);
    expect(init.mode).toBe("no-cors");
    expect(init.cache).toBe("no-store");
  });

  it("enforces safe custom schemes in buildSafeImportUrl and rejects XSS/web schemes", () => {
    expect(
      buildSafeImportUrl(
        "infuse://x-callback-url/add-emby?url={address}&user={username}&name={serverName}",
        { serverUrl: "https://emby.example.com:8920/media", serverName: "YiYi HK", username: "alice" },
      ),
    ).toBe(
      "infuse://x-callback-url/add-emby?url=https%3A%2F%2Femby.example.com%3A8920%2Fmedia&user=alice&name=YiYi%20HK",
    );

    expect(buildSafeImportUrl("javascript:alert(1)", { serverUrl: "https://a.com" })).toBeNull();
    expect(buildSafeImportUrl("https://evil.example.com?u={username}", { serverUrl: "https://a.com" })).toBeNull();
    expect(buildSafeImportUrl("data:text/html,<script>", { serverUrl: "https://a.com" })).toBeNull();
    expect(buildSafeImportUrl("intent://foo", { serverUrl: "https://a.com" })).toBeNull();
    expect(buildSafeImportUrl("infuse://bad\nnewline", { serverUrl: "https://a.com" })).toBeNull();
  });

  it("parses deep-link invite code and tg_bind token from both hash and search", () => {
    expect(parseDeepLink({ hash: "#/register?code=INV999", search: "" })).toEqual({
      inviteCode: "INV999",
      tgBindToken: null,
    });
    expect(parseDeepLink({ hash: "#/portal?tg_bind=abcdef0123456789abcdef0123456789", search: "" })).toEqual({
      inviteCode: null,
      tgBindToken: "abcdef0123456789abcdef0123456789",
    });
    expect(parseDeepLink({ hash: "", search: "?code=QUERY1&tg_bind=tok123" })).toEqual({
      inviteCode: "QUERY1",
      tgBindToken: "tok123",
    });
  });

  it("builds Apple TV module download URLs cleanly", () => {
    expect(buildAppleTvModuleUrl("https://tv.example.com/", "tok_abc", "sgmodule")).toBe(
      "https://tv.example.com/apple-tv/v1/i/tok_abc/module.sgmodule",
    );
  });

  it("enforces 2 MiB avatar upload limit before sending network request", async () => {
    const mockFetch = vi.fn();
    const client = createPortalClient({
      storage: createMemoryStorageAdapter(),
      fetch: mockFetch as unknown as typeof fetch,
    });
    const bigBlob = new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: "image/png" });
    await expect(client.me.uploadAvatar(bigBlob)).rejects.toThrow(/2 MiB/);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
