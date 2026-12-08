import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  createMemoryStorageAdapter,
  createPortalClient,
  createWebPlayerClient,
  normalizeMyDriverAccounts,
  personalSelectableAuthModes,
  pickBestMediaSource,
  pickDeclaredSecrets,
  resolvePersonalQrAuth,
  stripIdentityFields,
  WEB_PLAYER_HEADER_NAME,
} from "../src/index.js";
import {
  PortalProvider,
  useAppleTv,
  useCloudPool,
  useLoginFlow,
  usePortalBootstrap,
  useSubscriptions,
  useWebPlayer,
} from "../src/react.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("Cloud pool helpers & security guardrails", () => {
  it("strips forbidden identity fields and filters declared secrets strictly", () => {
    const cleaned = stripIdentityFields({
      authMode: "OPEN_API",
      userId: 99,
      ownerUserId: 100,
      owner_user_id: 101,
      user_id: 102,
      secrets: { accessToken: "at" },
    });
    expect(cleaned).toEqual({ authMode: "OPEN_API", secrets: { accessToken: "at" } });

    expect(
      pickDeclaredSecrets(
        { accessToken: "a1", refreshToken: "r1", extraField: "ignored" },
        ["refreshToken"],
      ),
    ).toEqual({ refreshToken: "r1" });
  });

  it("maps personal QR auth and filters selectable auth modes per driver", () => {
    expect(resolvePersonalQrAuth("ONE_ONE_FIVE", "OPEN_API")?.kind).toBe("ONE_ONE_FIVE_DEVICE");
    expect(resolvePersonalQrAuth("BAIDU", "OAUTH")?.kind).toBe("BAIDU_OAUTH_DEVICE");
    expect(resolvePersonalQrAuth("UNKNOWN", "COOKIE")).toBeNull();

    expect(
      personalSelectableAuthModes({
        driverId: "BAIDU",
        authModes: [
          { mode: "COOKIE", verification: "VERIFIED" },
          { mode: "OAUTH", verification: "VERIFIED" },
        ],
      }),
    ).toEqual(["OAUTH"]);
  });

  it("normalizes driver accounts keeping unknown metrics as null rather than 0", () => {
    const groups = normalizeMyDriverAccounts([
      {
        driverId: "ONE_ONE_FIVE",
        driverName: "115 网盘",
        accounts: [
          {
            assetId: 7,
            accountMasked: "138****1234",
            status: "VALID",
            availableBytes: -1,
            activeSessions: 0,
            isMyDefault: true,
          },
        ],
      },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups?.[0]?.accounts[0]?.availableBytes).toBeNull();
    expect(groups?.[0]?.accounts[0]?.activeSessions).toBe(0);
    expect(groups?.[0]?.accounts[0]?.isMyDefault).toBe(true);
  });
});

describe("WebPlayerClient protocol & URL safety", () => {
  it("sends X-Emby-Token and X-YiYi-Web-Player headers and protects cross-origin stream URLs", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/Users/42/Views")) {
        const headers = new Headers(init?.headers);
        expect(headers.get("X-Emby-Token")).toBe("portal_tok_1");
        expect(headers.get(WEB_PLAYER_HEADER_NAME)).toBe("proof_xyz");
        return json({ Items: [{ Id: "lib1", Name: "电影" }] });
      }
      if (url.includes("/PlaybackInfo")) {
        return json({
          PlaySessionId: "ps_1",
          MediaSources: [
            {
              Id: "src1",
              DirectStreamUrl: "/Videos/item1/stream",
              MediaStreams: [
                { Index: 0, Type: "Video", Height: 2160 },
                { Index: 2, Type: "Subtitle", DeliveryUrl: "/Videos/item1/src1/Subtitles/2/0/Stream.srt" },
              ],
            },
          ],
        });
      }
      return json({});
    });

    const api = createWebPlayerClient({
      baseUrl: "https://play.example.com/",
      token: "portal_tok_1",
      userId: 42,
      webPlayerProof: "proof_xyz",
      fetch: mockFetch as unknown as typeof fetch,
    });

    const views = await api.getViews();
    expect(views[0]?.Name).toBe("电影");

    const info = await api.getPlaybackInfo("item1", true);
    const best = pickBestMediaSource(info.MediaSources);
    expect(best?.Id).toBe("src1");
    expect(api.streamUrl(best?.DirectStreamUrl)).toBe(
      "https://play.example.com/Videos/item1/stream?api_key=portal_tok_1",
    );
    // Cross-origin CDN URL must never leak api_key
    expect(api.streamUrl("https://cdn.other.example/video.mp4")).toBe(
      "https://cdn.other.example/video.mp4",
    );
    // Subtitle delivery normalizes .srt -> .vtt
    const sub = best?.MediaStreams?.find((s) => s.Type === "Subtitle");
    expect(api.resolveSubtitleUrl("item1", sub!, "src1")).toContain("/Stream.vtt?api_key=portal_tok_1");
  });
});

describe("Headless React hooks (bootstrap, login, subscriptions, cloud, appletv, player)", () => {
  it("loads bootstrap, authenticates, and operates all native headless module hooks", async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      calls.push({ url, method, body: typeof init?.body === "string" ? init.body : undefined });

      if (url === "/api/portal/v1/bootstrap") {
        return json({
          contractVersion: "1.0",
          setup: { initialized: true },
          license: { valid: true, state: "ACTIVE", code: null, message: null },
          branding: { systemName: "Test Cinema", logoUrl: null, webPlayerEnabled: true },
          auth: {
            password: true,
            google: { enabled: false, clientId: "" },
            telegram: { enabled: false, botUsername: "", botUrl: "" },
            registration: { enabled: true, emailEnabled: true, requireCode: false, full: false },
            passwordReset: { methods: ["email"] },
            adminLoginPolicy: "BLOCK_ADMIN",
          },
          portal: {
            mode: "HOSTED_BUNDLE",
            externalPortalUrl: "",
            registerUrlTemplate: "",
          },
        });
      }
      if (url === "/api/auth/login") {
        return json({
          id: 10,
          username: "viewer",
          isAdmin: false,
          accessToken: "portal_1234567890abcdef1234567890abcdef",
          tokenScope: "PORTAL",
          webPlayerEnabled: true,
        });
      }
      if (url === "/api/media/subscriptions/me/overview") {
        return json({
          portalEnabled: true,
          allowWashRequest: true,
          maxActivePerUser: 10,
          myActiveCount: 1,
          maxDailyPerUser: 5,
          myTodayCount: 0,
          mySubscriptions: [],
          communityActive: [],
          allowTorrentUpload: true,
          myTorrents: [],
        });
      }
      if (url === "/api/media/subscriptions/me" && method === "POST") {
        return json({ items: [], createdCount: 1, joinedCount: 0, message: "已提交求片" });
      }
      if (url === "/api/media/cloud-pool/me/drivers") {
        return json([
          {
            driverId: "ONE_ONE_FIVE",
            driverName: "115 网盘",
            accounts: [{ assetId: 11, accountMasked: "139****0000", status: "VALID", isMyDefault: true }],
          },
        ]);
      }
      if (url === "/api/storage/drivers") {
        return json({ drivers: [{ driverId: "ONE_ONE_FIVE", displayName: "115 网盘", authModes: [], fields: [] }] });
      }
      if (url === "/api/config/play-agent/redirect-drivers") {
        return json({ driverIds: ["ONE_ONE_FIVE"] });
      }
      if (url === "/api/media/cloud-pool/me/drivers/playback-issues") {
        return json([]);
      }
      if (url === "/api/config/appletv/availability") {
        return json({ available: true });
      }
      if (url === "/api/config/appletv/lines") {
        return json({ lines: [{ id: "hk1", name: "HK1", base: "https://hk1.example.com" }] });
      }
      if (url === "/api/auth/me/appletv/installations") {
        return json([{ installationId: 5, label: "客厅 ATV", boundAt: null, lastSeenAt: null }]);
      }
      if (url === "/api/auth/me/emby-config") {
        return json({
          username: "viewer",
          webPlayerProof: "proof_abc",
          servers: [{ id: "n1", kind: "NODE", name: "HK1", url: "https://hk1.example.com", status: "ONLINE", remark: null }],
        });
      }
      if (url === "https://hk1.example.com/emby/System/Ping") {
        return new Response("Emby Server", { status: 200 });
      }
      return new Response(null, { status: 404 });
    });

    const client = createPortalClient({
      storage: createMemoryStorageAdapter(),
      fetch: mockFetch as unknown as typeof fetch,
    });

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(PortalProvider, { client, children });

    const bootHook = renderHook(() => usePortalBootstrap(), { wrapper });
    await waitFor(() => expect(bootHook.result.current.loading).toBe(false));
    expect(bootHook.result.current.data?.branding.systemName).toBe("Test Cinema");

    const loginHook = renderHook(() => useLoginFlow(), { wrapper });
    await act(async () => {
      await loginHook.result.current.loginWithPassword("viewer", "pass123");
    });
    expect(loginHook.result.current.stage).toBe("authenticated");

    const subHook = renderHook(() => useSubscriptions(), { wrapper });
    await waitFor(() => expect(subHook.result.current.loading).toBe(false));
    expect(subHook.result.current.overview?.portalEnabled).toBe(true);
    await act(async () => {
      const res = await subHook.result.current.submit({ mediaType: "MOVIE", tmdbId: 603 });
      expect(res?.createdCount).toBe(1);
    });

    const cloudHook = renderHook(() => useCloudPool(), { wrapper });
    await waitFor(() => expect(cloudHook.result.current.loading).toBe(false));
    expect(cloudHook.result.current.groups[0]?.driverId).toBe("ONE_ONE_FIVE");
    expect(cloudHook.result.current.redirectDriverIds).toEqual(["ONE_ONE_FIVE"]);

    const atvHook = renderHook(() => useAppleTv(), { wrapper });
    await waitFor(() => expect(atvHook.result.current.loading).toBe(false));
    expect(atvHook.result.current.available).toBe(true);
    expect(atvHook.result.current.installations).toHaveLength(1);

    const playerHook = renderHook(() => useWebPlayer(), { wrapper });
    await waitFor(() => expect(playerHook.result.current.loading).toBe(false));
    expect(playerHook.result.current.activeServer?.name).toBe("HK1");
    expect(playerHook.result.current.api?.baseUrl).toBe("https://hk1.example.com");
    expect(calls.some((c) => c.url === "/api/media/subscriptions/me" && c.method === "POST")).toBe(true);
  });
});
