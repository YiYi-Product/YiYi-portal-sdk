import type { PortalBootstrap } from "@yiyi/portal-sdk";

export interface MockFetchOptions {
  systemName?: string;
  webPlayerEnabled?: boolean;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function parseJsonBody(init?: RequestInit): Record<string, unknown> {
  if (!init?.body || typeof init.body !== "string") return {};
  try {
    return JSON.parse(init.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function createMockPortalFetch(opts: MockFetchOptions = {}): typeof globalThis.fetch {
  const systemName = opts.systemName ?? "YiYi Cinema (Mock)";
  const webPlayerEnabled = opts.webPlayerEnabled ?? true;

  let balance = 160;
  let checkedInToday = false;
  let expiresAt = new Date(Date.now() + 28 * 86400_000).toISOString();
  let approvalChecks = 0;

  let securityState = {
    tg2faState: "INHERIT" as "INHERIT" | "USER_ON" | "FORCED_ON" | "FORCED_OFF",
    telegramAvailable: true,
    effectiveTg2fa: false,
    siteMode: "OPTIONAL" as "OFF" | "OPTIONAL" | "REQUIRED",
    telegramBound: true,
    canToggle: true,
  };

  let activeSessions = [
    {
      id: 1,
      clientName: "YiYi Custom Portal",
      deviceName: "Chrome on macOS",
      deviceId: "dev-1",
      remoteEndPoint: "127.0.0.1",
      streaming: false,
      createdAt: new Date(Date.now() - 3600_000).toISOString(),
      lastActivityAt: new Date().toISOString(),
      aliveSeconds: 3600,
      current: true,
    },
    {
      id: 2,
      clientName: "Infuse",
      deviceName: "Apple TV 4K",
      deviceId: "dev-2",
      remoteEndPoint: "192.168.1.24",
      streaming: true,
      createdAt: new Date(Date.now() - 7200_000).toISOString(),
      lastActivityAt: new Date(Date.now() - 120_000).toISOString(),
      aliveSeconds: 7200,
      current: false,
    },
  ];

  let appleTvInstallations: Array<{
    id: number;
    label: string;
    boundAt: string | null;
    lastSeenAt: string | null;
  }> = [
    {
      id: 301,
      label: "客厅 Apple TV",
      boundAt: new Date(Date.now() - 3 * 86400_000).toISOString(),
      lastSeenAt: new Date(Date.now() - 600_000).toISOString(),
    },
  ];

  let mySubscriptions: Array<Record<string, unknown>> = [
    {
      id: 501,
      mediaType: "MOVIE",
      tmdbId: 693134,
      imdbId: "tt15239678",
      seasonNumber: 0,
      title: "沙丘2",
      originalTitle: "Dune: Part Two",
      releaseYear: 2024,
      posterPath: null,
      backdropPath: null,
      overview: "保罗·厄崔迪与弗雷曼人联手踏上复仇之路。",
      voteAverage: 8.3,
      requestIntent: "MISSING",
      status: "DISPATCHED",
      creatorUserId: 1001,
      creatorUsername: "demo",
      voterCount: 3,
      joinedByMe: true,
      myNote: "优先 4K HDR",
      tmdbTotalEpisodes: null,
      tmdbAiredEpisodes: null,
      libraryExistingEpisodes: 0,
      mpConnectionId: "mp-1",
      mpConnectionName: "MoviePilot 主站",
      mpSubscribeId: 9001,
      mpState: "R",
      mpLackEpisodes: null,
      mpBestVersion: true,
      mpLastError: null,
      mpSyncedAt: new Date().toISOString(),
      reviewedByUsername: "admin",
      reviewNote: null,
      reviewedAt: new Date(Date.now() - 3600_000).toISOString(),
      completedAt: null,
      createdAt: new Date(Date.now() - 7200_000).toISOString(),
      updatedAt: new Date().toISOString(),
      libraryCheck: null,
      voters: [{ userId: 1001, username: "demo", userNote: "优先 4K HDR", createdAt: new Date().toISOString() }],
    },
  ];

  let myTorrents: Array<Record<string, unknown>> = [];

  let cloudAccountsByDriver: Record<string, Array<Record<string, unknown>>> = {
    ONE_ONE_FIVE: [
      {
        assetId: 801,
        driverId: "ONE_ONE_FIVE",
        accountMask: "115-demo***01",
        accountName: "主力 115 会员",
        status: "VALID",
        healthStatus: "HEALTHY",
        statusText: "运行正常",
        lastCheckResult: "OK",
        lastCheckErrorCode: null,
        lastCheckMessage: "校验通过",
        isMyDefault: true,
        shared: false,
        sharedScope: null,
        allowServerProxy: false,
        allowBackgroundTransfer: true,
        allowCacheCleanup: true,
        cacheBudgetBytes: 50 * 1024 ** 3,
        availableBytes: 2400 * 1024 ** 3,
        usedBytes: 600 * 1024 ** 3,
        capacityTotalBytes: 3000 * 1024 ** 3,
        savedFileCount: 12,
        activeSessions: 0,
        maxConcurrentSessions: 2,
        credentialConfigured: true,
        credentialExpiresAt: null,
        authMode: "OPEN_API",
        targetRootId: "dir-nexo",
        targetRootName: "/YiYi播放缓存",
        blockedReasons: [],
      },
    ],
    QUARK: [],
  };
  let nextAssetId = 802;
  let qrPollCounter = 0;

  let favoriteItems = [
    {
      itemId: "movie-1",
      title: "Interstellar",
      posterUrl: null,
      tmdbId: 157336,
      mediaType: "Movie",
      releaseDate: "2014-11-05",
      playable: true,
    },
    {
      itemId: "movie-2",
      title: "Blade Runner 2049",
      posterUrl: null,
      tmdbId: 335984,
      mediaType: "Movie",
      releaseDate: "2017-10-04",
      playable: true,
    },
  ];
  let watchHistory = [
    {
      id: 101,
      userId: 1001,
      mediaType: "Movie",
      mediaTitle: "Dune: Part Two",
      mediaSubTitle: "4K HDR",
      seriesName: null,
      posterUrl: null,
      source: "Emby",
      tmdbId: 693134,
      imdbId: "tt15239678",
      progressSeconds: 5400,
      durationSeconds: 9960,
      isCompleted: false,
      seasonNumber: null,
      episodeNumber: null,
      watchedAt: new Date(Date.now() - 3600_000).toISOString(),
    },
    {
      id: 102,
      userId: 1001,
      mediaType: "Episode",
      mediaTitle: "Severance",
      mediaSubTitle: "S02E01",
      seriesName: "Severance",
      posterUrl: null,
      source: "Emby",
      tmdbId: 95396,
      imdbId: null,
      progressSeconds: 2900,
      durationSeconds: 3000,
      isCompleted: true,
      seasonNumber: 2,
      episodeNumber: 1,
      watchedAt: new Date(Date.now() - 86400_000).toISOString(),
    },
  ];
  let inviteCodes = [
    {
      id: 1,
      code: "YIYI-DEMO-2026",
      expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
      createdAt: new Date(Date.now() - 86400_000).toISOString(),
    },
  ];
  let remainingQuota = 3;

  // Mock Emby catalog for native WebPlayer
  const mockEmbyViews = [
    { Id: "lib-movies", Name: "电影", CollectionType: "movies" },
    { Id: "lib-series", Name: "剧集", CollectionType: "tvshows" },
  ];
  const mockEmbyItems: Array<Record<string, unknown>> = [
    {
      Id: "movie-1",
      Name: "星际穿越",
      OriginalTitle: "Interstellar",
      Type: "Movie",
      ParentId: "lib-movies",
      ProductionYear: 2014,
      CommunityRating: 8.7,
      OfficialRating: "PG-13",
      RunTimeTicks: 10140 * 10_000_000,
      Genres: ["科幻", "冒险", "剧情"],
      Overview: "近未来地球生态危机，库珀率领宇航员穿越虫洞为人类寻找新家园。",
      UserData: { PlaybackPositionTicks: 3200 * 10_000_000, PlayedPercentage: 32, IsFavorite: true, Played: false },
      MediaSources: [
        {
          Id: "src-interstellar-4k",
          Name: "4K REMUX",
          Container: "mp4",
          DirectStreamUrl: "/Videos/movie-1/stream.mp4",
          RunTimeTicks: 10140 * 10_000_000,
          Bitrate: 45_000_000,
          MediaStreams: [
            { Index: 0, Type: "Video", Codec: "hevc", Height: 2160, VideoRangeType: "HDR10" },
            { Index: 1, Type: "Audio", Codec: "aac", Language: "eng", DisplayTitle: "英语 5.1" },
            {
              Index: 2,
              Type: "Subtitle",
              Codec: "subrip",
              Language: "chi",
              DisplayTitle: "简体中文",
              IsDefault: true,
              DeliveryUrl: "/Videos/movie-1/src-interstellar-4k/Subtitles/2/0/Stream.srt",
            },
          ],
        },
      ],
    },
    {
      Id: "series-1",
      Name: "人生切割术",
      OriginalTitle: "Severance",
      Type: "Series",
      ParentId: "lib-series",
      ProductionYear: 2022,
      CommunityRating: 8.8,
      OfficialRating: "TV-MA",
      Genres: ["悬疑", "科幻"],
      Overview: "卢蒙工业员工接受记忆分离手术，工作与生活记忆彼此隔绝。",
      UserData: { IsFavorite: false, Played: false },
    },
  ];
  const mockSeasons = [
    { Id: "season-1", Name: "第 1 季", Type: "Season", SeriesId: "series-1", IndexNumber: 1 },
  ];
  const mockEpisodes = [
    {
      Id: "ep-101",
      Name: "关于地狱的好消息",
      Type: "Episode",
      SeriesId: "series-1",
      SeriesName: "人生切割术",
      ParentId: "season-1",
      ParentIndexNumber: 1,
      IndexNumber: 1,
      RunTimeTicks: 3420 * 10_000_000,
      Overview: "马克在卢蒙工业迎来了新同事赫莉。",
      UserData: { Played: false, PlaybackPositionTicks: 0 },
      MediaSources: [
        {
          Id: "src-ep-101",
          Name: "1080p WEB-DL",
          Container: "m3u8",
          DirectStreamUrl: "/Videos/ep-101/master.m3u8",
          RunTimeTicks: 3420 * 10_000_000,
          MediaStreams: [
            { Index: 0, Type: "Video", Codec: "h264", Height: 1080 },
            { Index: 1, Type: "Audio", Codec: "aac", Language: "eng", DisplayTitle: "英语" },
          ],
        },
      ],
    },
  ];

  const bootstrapPayload: PortalBootstrap = {
    contractVersion: "1.0",
    setup: { initialized: true },
    license: { valid: true, state: "ACTIVE", code: null, message: null },
    branding: {
      systemName,
      logoUrl: null,
      webPlayerEnabled,
    },
    auth: {
      password: true,
      google: { enabled: false, clientId: "" },
      telegram: {
        enabled: true,
        botUsername: "yiyi_demo_bot",
        botUrl: "https://t.me/yiyi_demo_bot",
      },
      registration: { enabled: true, emailEnabled: true, requireCode: true, full: false },
      passwordReset: { methods: ["email", "telegram"] },
      adminLoginPolicy: "BLOCK_ADMIN",
    },
    portal: {
      mode: "HOSTED_BUNDLE",
      externalPortalUrl: "",
      registerUrlTemplate: "",
    },
  };

  const demoProfile = () => ({
    id: 1001,
    username: "demo",
    avatarUrl: null,
    enabled: true,
    expiresAt,
    lastLoginAt: new Date().toISOString(),
    lastActivityAt: new Date().toISOString(),
    createdAt: "2026-01-01T00:00:00Z",
    hasPassword: true,
    hasEmail: true,
    hasTelegram: true,
    warnDaysBefore: 7,
    graceDaysAfter: 3,
    expired: false,
    inGracePeriod: false,
    webPlayerEnabled,
    isAdmin: false,
  });

  const demoTrafficQuota = () => ({
    enabled: true,
    periodType: "MONTH",
    limitBytes: 500 * 1024 * 1024 * 1024,
    usedBytes: 142 * 1024 * 1024 * 1024,
    remainingBytes: 358 * 1024 * 1024 * 1024,
    usagePercent: 28,
    periodStart: new Date(Date.now() - 10 * 86400_000).toISOString(),
    resetAt: new Date(Date.now() + 20 * 86400_000).toISOString(),
    exhausted: false,
    expiresAt,
    expired: false,
  });

  const demoCheckinCalendar = () => {
    const now = new Date();
    return {
      enabled: true,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      balance,
      checkedInToday,
      todayReward: checkedInToday ? 15 : null,
      rewardMin: 5,
      rewardMax: 25,
      days: checkedInToday
        ? [{ date: now.toISOString().slice(0, 10), reward: 15, balanceAfter: balance }]
        : [],
    };
  };

  const mockFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const urlObj = new URL(rawUrl, "http://localhost");
    const pathname = urlObj.pathname;
    const method = (init?.method ?? "GET").toUpperCase();
    const body = parseJsonBody(init);

    // Health probe (latency check)
    if (pathname.endsWith("/health")) {
      return new Response("ok", { status: 200 });
    }

    // ── Mock Play Agent / Emby Protocol Routes ──────────────────────────────
    if (urlObj.hostname === "hk.example.com" || urlObj.hostname === "sg.example.com") {
      if (pathname.match(/^\/Users\/[^/]+\/Views$/)) {
        return json({ Items: mockEmbyViews, TotalRecordCount: mockEmbyViews.length });
      }
      if (pathname.match(/^\/Users\/[^/]+\/Items\/Resume$/)) {
        return json({ Items: [mockEmbyItems[0]], TotalRecordCount: 1 });
      }
      if (pathname.match(/^\/Users\/[^/]+\/Items\/Latest$/)) {
        const parentId = urlObj.searchParams.get("ParentId");
        const filtered = parentId
          ? mockEmbyItems.filter((it) => it.ParentId === parentId)
          : mockEmbyItems;
        return json(filtered);
      }
      if (pathname.match(/^\/Users\/[^/]+\/Items$/) && method === "GET") {
        const parentId = urlObj.searchParams.get("ParentId");
        const searchTerm = (urlObj.searchParams.get("SearchTerm") ?? "").trim().toLowerCase();
        const items = mockEmbyItems.filter((it) => {
          if (parentId && it.ParentId !== parentId) return false;
          if (searchTerm) {
            const hay = `${it.Name ?? ""} ${it.OriginalTitle ?? ""}`.toLowerCase();
            return hay.includes(searchTerm);
          }
          return true;
        });
        return json({ Items: items, TotalRecordCount: items.length });
      }
      const itemMatch = pathname.match(/^\/Users\/[^/]+\/Items\/([^/]+)$/);
      if (itemMatch && method === "GET") {
        const id = decodeURIComponent(itemMatch[1]);
        const found = [...mockEmbyItems, ...mockEpisodes].find((it) => it.Id === id);
        return found ? json(found) : json({ message: "Item not found" }, 404);
      }
      if (pathname.match(/^\/Items\/[^/]+\/Similar$/)) {
        return json({ Items: mockEmbyItems.slice(0, 1), TotalRecordCount: 1 });
      }
      if (pathname.match(/^\/Shows\/[^/]+\/Seasons$/)) {
        return json({ Items: mockSeasons, TotalRecordCount: mockSeasons.length });
      }
      if (pathname.match(/^\/Shows\/[^/]+\/Episodes$/)) {
        return json({ Items: mockEpisodes, TotalRecordCount: mockEpisodes.length });
      }
      if (pathname === "/Shows/NextUp") {
        return json({ Items: [mockEpisodes[0]], TotalRecordCount: 1 });
      }
      const playbackMatch = pathname.match(/^\/Items\/([^/]+)\/PlaybackInfo$/);
      if (playbackMatch && method === "POST") {
        const id = decodeURIComponent(playbackMatch[1]);
        const found = [...mockEmbyItems, ...mockEpisodes].find((it) => it.Id === id);
        return json({
          PlaySessionId: `mock-play-${id}`,
          MediaSources: (found?.MediaSources as unknown[]) ?? [],
        });
      }
      if (
        pathname.startsWith("/Sessions/Playing") ||
        pathname.includes("/FavoriteItems/") ||
        pathname.includes("/PlayedItems/") ||
        pathname.includes("/HideFromResume")
      ) {
        return new Response(null, { status: 204 });
      }
      return json({ message: `Mock Emby route not implemented: ${method} ${pathname}` }, 404);
    }

    // ── Bootstrap & Public ──────────────────────────────────────────────────
    if (pathname === "/api/portal/v1/bootstrap" && method === "GET") {
      return json(bootstrapPayload);
    }
    if (pathname === "/api/media/public/trending-posters" && method === "GET") {
      return json({
        items: [
          { title: "Dune: Part Two", mediaType: "MOVIE", posterUrl: "", voteAverage: 8.3, releaseYear: 2024 },
          { title: "Severance", mediaType: "TV", posterUrl: "", voteAverage: 8.7, releaseYear: 2022 },
          { title: "Oppenheimer", mediaType: "MOVIE", posterUrl: "", voteAverage: 8.1, releaseYear: 2023 },
        ],
      });
    }

    // ── Auth ────────────────────────────────────────────────────────────────
    if (pathname === "/api/auth/login" && method === "POST") {
      const username = String(body.username ?? "").trim();
      const password = String(body.password ?? "");
      if (!username || !password) {
        return json({ message: "请输入用户名和密码" }, 400);
      }
      if (username === "admin") {
        return json(
          {
            code: "ADMIN_USE_OFFICIAL_CONSOLE",
            message: "管理员请使用官方管理后台入口 /admin/ 登录",
          },
          403,
        );
      }
      if (username === "tg2fa") {
        approvalChecks = 0;
        return json({
          pendingApproval: true,
          approvalId: "mock-appr-001",
          approvalSecret: "mock-secret-001",
          expiresAt: new Date(Date.now() + 180_000).toISOString(),
          message: "请在 Telegram Bot 中点击「允许登录」",
        });
      }
      if (username === "mfa") {
        return json({
          mfaRequired: "TOTP",
          mfaTicket: "mock-mfa-ticket-001",
          message: "请输入 6 位动态验证码（Mock 验证码: 123456）",
        });
      }
      return json({
        id: 1001,
        username,
        avatarUrl: null,
        enabled: true,
        isAdmin: false,
        expiresAt,
        authenticated: true,
        accessToken: "portal_deadbeef0123456789abcdef01234567",
        tokenScope: "PORTAL",
        allowedMenuKeys: [],
        webPlayerEnabled,
      });
    }

    if (pathname === "/api/auth/login/approval/status" && method === "POST") {
      approvalChecks += 1;
      return json({
        status: approvalChecks >= 2 ? "APPROVED" : "PENDING",
        expiresAt: new Date(Date.now() + 180_000).toISOString(),
        promoted: false,
      });
    }

    if (pathname === "/api/auth/login/redeem" && method === "POST") {
      return json({
        id: 1001,
        userId: 1001,
        username: "tg2fa",
        avatarUrl: null,
        enabled: true,
        isAdmin: false,
        expiresAt,
        accessToken: "portal_feedface0123456789abcdef01234567",
        tokenScope: "PORTAL",
        allowedMenuKeys: [],
        webPlayerEnabled,
      });
    }

    if (pathname.startsWith("/api/auth/login/approval/") && pathname.endsWith("/resend")) {
      return json({ resent: true });
    }

    if (pathname === "/api/auth/login/mfa/verify" && method === "POST") {
      if (String(body.code ?? "") !== "123456") {
        return json({ code: "MFA_INVALID", message: "验证码错误（Mock 模式请输入 123456）", remainingAttempts: 4 }, 401);
      }
      return json({
        id: 1001,
        userId: 1001,
        username: "mfa",
        avatarUrl: null,
        enabled: true,
        isAdmin: false,
        expiresAt,
        accessToken: "portal_cafebabe0123456789abcdef01234567",
        tokenScope: "PORTAL",
        allowedMenuKeys: [],
        webPlayerEnabled,
      });
    }

    if (pathname === "/api/auth/telegram/miniapp/login" && method === "POST") {
      return json({
        id: 1001,
        username: "tg_miniapp_user",
        avatarUrl: null,
        enabled: true,
        isAdmin: false,
        expiresAt,
        accessToken: "portal_11223344556677889900aabbccddeeff",
        tokenScope: "PORTAL",
        allowedMenuKeys: [],
        webPlayerEnabled,
      });
    }

    // Registration & password reset
    if (pathname === "/api/auth/register/status") {
      return json({
        registrationEnabled: true,
        emailRegistrationEnabled: true,
        requireCode: true,
        registrationFull: false,
      });
    }
    if (pathname === "/api/auth/register/start" && method === "POST") {
      return new Response(null, { status: 204 });
    }
    if (pathname === "/api/auth/register/verify" && method === "POST") {
      return json({
        id: 1002,
        username: "newuser",
        avatarUrl: null,
        enabled: true,
        isAdmin: false,
        expiresAt,
        accessToken: "portal_99887766554433221100ffeeddccbbaa",
        tokenScope: "PORTAL",
        allowedMenuKeys: [],
        webPlayerEnabled,
      });
    }
    if (pathname === "/api/auth/password-reset/request" && method === "POST") {
      return json({ methods: ["email", "telegram"] });
    }
    if (pathname === "/api/auth/password-reset/send-code" && method === "POST") {
      return json({ sent: true });
    }
    if (pathname === "/api/auth/password-reset/verify-code" && method === "POST") {
      return json({ resetToken: "mock-reset-token-123" });
    }
    if (pathname === "/api/auth/password-reset/reset" && method === "POST") {
      return json({ success: true });
    }

    // ── Overview, Profile, Sessions & Security ──────────────────────────────
    if (pathname === "/api/portal/v1/me/overview" && method === "GET") {
      return json({
        profile: demoProfile(),
        trafficQuota: demoTrafficQuota(),
        checkin: demoCheckinCalendar(),
        invitationSettings: { enabled: true, codeExpiresInDays: 7, accountDurationDays: 30 },
        appleTvAvailable: true,
        serverCount: 2,
      });
    }
    if (pathname === "/api/auth/me" && method === "GET") {
      return json(demoProfile());
    }
    if (pathname === "/api/auth/me/session-info" && method === "GET") {
      return json({
        id: 1001,
        username: "demo",
        avatarUrl: null,
        isAdmin: false,
        allowedMenuKeys: [],
        webPlayerEnabled,
        nodeAccessMode: "ALL",
        allowedNodeIds: [],
        tokenScope: "PORTAL",
        hasConsoleAccess: false,
      });
    }
    if (pathname === "/api/auth/me/sessions/current" && method === "POST") {
      return json({ revoked: true });
    }
    if (pathname === "/api/auth/me/sessions" && method === "GET") {
      return json(activeSessions);
    }
    if (pathname === "/api/auth/me/sessions/others" && method === "DELETE") {
      const removed = activeSessions.filter((s) => !s.current).length;
      activeSessions = activeSessions.filter((s) => s.current);
      return json({ revokedCount: removed });
    }
    const delSessionMatch = pathname.match(/^\/api\/auth\/me\/sessions\/(\d+)$/);
    if (delSessionMatch && method === "DELETE") {
      const id = Number(delSessionMatch[1]);
      activeSessions = activeSessions.filter((s) => s.id !== id);
      return json({ revoked: true });
    }
    if (pathname === "/api/auth/me/security" && method === "GET") {
      return json(securityState);
    }
    if (pathname === "/api/auth/me/security/tg2fa" && method === "PUT") {
      securityState = { ...securityState, tg2faState: "USER_ON", effectiveTg2fa: true };
      return json({ tg2faState: "USER_ON", effective: true });
    }
    if (pathname === "/api/auth/me/security/tg2fa/disable/request" && method === "POST") {
      return json({
        pending: true,
        actionId: "sec-disable-1",
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        message: "已向绑定的 Telegram 发送关闭确认消息",
      });
    }
    if (pathname === "/api/auth/me/security/telegram/rebind" && method === "POST") {
      return json({
        pending: true,
        actionId: "sec-rebind-1",
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        message: "已发送换绑确认到原 Telegram 账号",
      });
    }

    // ── Clients & Emby Config ───────────────────────────────────────────────
    if (pathname === "/api/auth/me/emby-config" && method === "GET") {
      return json({
        username: "demo",
        playbackBlockCode: null,
        playbackResetAt: null,
        webPlayerProof: "mock-web-player-proof",
        servers: [
          { id: "node-hk-01", kind: "NODE", name: "香港主力直连", url: "https://hk.example.com", status: "ONLINE", remark: "推荐 4K" },
          { id: "manual:2", kind: "MANUAL", name: "新加坡备用线路", url: "https://sg.example.com", status: "ONLINE", remark: "晚高峰稳定" },
        ],
      });
    }
    if (pathname === "/api/config/client-allow/import-apps" && method === "GET") {
      return json({
        mode: "WHITELIST",
        enabled: true,
        apps: [
          { id: 1, name: "Infuse", importUrlTemplate: "infuse://x-callback-url/add-emby?url={address}&user={username}&name={serverName}" },
          { id: 2, name: "SenPlayer", importUrlTemplate: "senplayer://emby?host={host}&port={port}&scheme={scheme}&user={username}" },
        ],
      });
    }

    // ── Apple TV ────────────────────────────────────────────────────────────
    if (pathname === "/api/config/appletv/availability" && method === "GET") {
      return json({ available: true });
    }
    if (pathname === "/api/config/appletv/lines" && method === "GET") {
      return json({
        lines: [
          { id: "line-hk", name: "香港高速直连", host: "hk.example.com", status: "ONLINE", isDefault: true },
          { id: "line-sg", name: "新加坡备用", host: "sg.example.com", status: "ONLINE", isDefault: false },
        ],
      });
    }
    if (pathname === "/api/auth/me/appletv/installations" && method === "GET") {
      return json(appleTvInstallations);
    }
    if (pathname === "/api/auth/me/appletv/module" && method === "POST") {
      const label = String(body.label ?? "").trim() || "我的 Apple TV";
      const newId = Date.now() % 100_000;
      const token = `atv_mock_${newId}`;
      const newInst = {
        id: newId,
        label,
        boundAt: new Date().toISOString(),
        lastSeenAt: null,
      };
      appleTvInstallations = [newInst, ...appleTvInstallations];
      return json({
        installationId: newId,
        label,
        token,
        base: "https://hk.example.com",
      });
    }
    const delAtvMatch = pathname.match(/^\/api\/auth\/me\/appletv\/installations\/(\d+)$/);
    if (delAtvMatch && method === "DELETE") {
      const id = Number(delAtvMatch[1]);
      appleTvInstallations = appleTvInstallations.filter((item) => item.id !== id);
      return new Response(null, { status: 204 });
    }

    // ── Subscriptions & Torrents ────────────────────────────────────────────
    if (pathname === "/api/media/subscriptions/me/overview" && method === "GET") {
      return json({
        portalEnabled: true,
        allowWashRequest: true,
        maxActivePerUser: 10,
        myActiveCount: mySubscriptions.length,
        maxDailyPerUser: 5,
        myTodayCount: 1,
        mySubscriptions,
        communityActive: mySubscriptions,
        allowTorrentUpload: true,
        maxDailyTorrentUploads: 3,
        myTodayTorrentCount: myTorrents.length,
        maxTorrentSizeMb: 10,
        myTorrents,
      });
    }
    if (pathname === "/api/media/subscriptions/me/search" && method === "GET") {
      const q = (urlObj.searchParams.get("query") ?? "").trim();
      return json({
        query: q,
        items: [
          {
            mediaType: "MOVIE",
            tmdbId: 27205,
            title: q ? `${q} (TMDB 匹配)` : "盗梦空间",
            originalTitle: "Inception",
            releaseYear: 2010,
            releaseDate: "2010-07-16",
            overview: "潜入他人梦境窃取并植入意念的科幻经典。",
            posterPath: null,
            backdropPath: null,
            voteAverage: 8.4,
            libraryStatus: {
              presence: "NOT_IN_LIBRARY",
              playableForViewer: false,
              existingSeasonCount: 0,
              existingEpisodeCount: 0,
              qualityBadge: null,
              fuzzyMatchedTitle: null,
              activeSubscriptionState: "NONE",
              activeSubscriptionId: null,
              activeVoterCount: 0,
            },
          },
        ],
      });
    }
    if (pathname === "/api/media/subscriptions/me/library-check" && method === "GET") {
      const mediaType = (urlObj.searchParams.get("mediaType") ?? "MOVIE") as "MOVIE" | "TV";
      const tmdbId = Number(urlObj.searchParams.get("tmdbId") ?? 27205);
      return json({
        mediaType,
        tmdbId,
        imdbId: "tt1375666",
        title: "盗梦空间",
        originalTitle: "Inception",
        releaseYear: 2010,
        overview: "潜入他人梦境窃取并植入意念的科幻经典。",
        posterPath: null,
        backdropPath: null,
        voteAverage: 8.4,
        overallCompleteness: "MISSING",
        playableForViewer: false,
        qualityBadge: null,
        fuzzyMatchedTitle: null,
        matchedLibraries: [],
        seasons: [],
        activeSubscriptionState: "NONE",
        activeSubscriptionId: null,
        activeSubscriptionStatus: null,
        activeVoterCount: 0,
        suggestedAction: "SUBSCRIBE",
        summaryText: "片库暂未收录，可提交求片订阅。",
      });
    }
    if (pathname === "/api/media/subscriptions/me/season-episodes" && method === "GET") {
      return json({
        tmdbId: Number(urlObj.searchParams.get("tmdbId") ?? 1),
        seasonNumber: Number(urlObj.searchParams.get("seasonNumber") ?? 1),
        seasonName: "第 1 季",
        totalEpisodes: 2,
        airedEpisodes: 2,
        existingEpisodeCount: 1,
        episodes: [
          { episodeNumber: 1, name: "第 1 集", airDate: "2024-01-01", runtime: 50, aired: true, inLibrary: true, qualityBadge: "4K", matchedLibraries: ["剧集"] },
          { episodeNumber: 2, name: "第 2 集", airDate: "2024-01-08", runtime: 52, aired: true, inLibrary: false, qualityBadge: null, matchedLibraries: [] },
        ],
      });
    }
    if (pathname === "/api/media/subscriptions/me" && method === "POST") {
      const nextId = 500 + mySubscriptions.length + 1;
      const created = {
        ...mySubscriptions[0],
        id: nextId,
        mediaType: (body.mediaType === "TV" ? "TV" : "MOVIE") as "MOVIE" | "TV",
        tmdbId: Number(body.tmdbId ?? 27205),
        title: "盗梦空间",
        originalTitle: "Inception",
        status: "PENDING",
        myNote: typeof body.note === "string" ? body.note : null,
      };
      mySubscriptions = [created, ...mySubscriptions];
      return json({
        items: [created],
        createdCount: 1,
        joinedCount: 0,
        message: "求片订阅已提交，等待审核",
      });
    }
    const delSubMatch = pathname.match(/^\/api\/media\/subscriptions\/me\/(\d+)$/);
    if (delSubMatch && method === "DELETE") {
      const id = Number(delSubMatch[1]);
      mySubscriptions = mySubscriptions.filter((s) => s.id !== id);
      return new Response(null, { status: 204 });
    }
    if (pathname === "/api/media/subscriptions/me/torrents/parse" && method === "POST") {
      return json({
        infoHash: "abcdef0123456789abcdef0123456789abcdef01",
        torrentFileName: "Inception.2010.2160p.torrent",
        torrentName: "Inception.2010.2160p.UHD.BluRay",
        totalSizeBytes: 58 * 1024 ** 3,
        fileCount: 1,
        videoFileCount: 1,
        isPrivate: true,
        trackerHosts: ["tracker.example.com"],
        qualityBadge: "2160p REMUX",
        files: [{ path: "Inception.2010.mkv", size: 58 * 1024 ** 3, video: true, season: null, episode: null }],
        likelyMediaType: "MOVIE",
        detectedTitle: "Inception",
        detectedYear: 2010,
        detectedSeason: null,
        detectedEpisodes: [],
        wholeSeasonHint: false,
        tmdbEnabled: true,
        autoMatchedItem: {
          mediaType: "MOVIE",
          tmdbId: 27205,
          title: "盗梦空间",
          originalTitle: "Inception",
          releaseYear: 2010,
          overview: "",
          posterPath: null,
          backdropPath: null,
          voteAverage: 8.4,
          popularity: 95,
        },
        candidates: [],
        libraryCheck: null,
        episodeMatch: null,
        duplicateSubmission: null,
        warnings: [],
      });
    }
    if (pathname === "/api/media/subscriptions/me/torrents" && method === "POST") {
      const next = {
        id: 700 + myTorrents.length + 1,
        infoHash: "abcdef0123456789abcdef0123456789abcdef01",
        torrentFileName: "Inception.2010.2160p.torrent",
        torrentName: "Inception.2010.2160p.UHD.BluRay",
        totalSizeBytes: 58 * 1024 ** 3,
        fileCount: 1,
        videoFileCount: 1,
        isPrivate: true,
        trackerHosts: ["tracker.example.com"],
        qualityBadge: "2160p REMUX",
        files: [],
        detectedEpisodes: [],
        hasStoredPayload: true,
        mediaType: "MOVIE",
        tmdbId: 27205,
        imdbId: "tt1375666",
        seasonNumber: 0,
        targetEpisodes: [],
        wholeSeason: false,
        title: "盗梦空间",
        originalTitle: "Inception",
        releaseYear: 2010,
        posterPath: null,
        backdropPath: null,
        overview: null,
        voteAverage: 8.4,
        requestIntent: "MISSING",
        status: "PENDING",
        linkedSubscriptionId: null,
        uploaderUserId: 1001,
        uploaderUsername: "demo",
        userNote: null,
        mpConnectionId: null,
        mpConnectionName: null,
        mpDownloadHash: null,
        mpDownloader: null,
        mpDownloadState: null,
        mpDownloadProgress: null,
        mpLastError: null,
        mpDispatchedAt: null,
        mpSyncedAt: null,
        reviewedByUsername: null,
        reviewNote: null,
        reviewedAt: null,
        completedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        libraryCheck: null,
        episodeMatch: null,
      };
      myTorrents = [next, ...myTorrents];
      return json(next);
    }
    const delTorrentMatch = pathname.match(/^\/api\/media\/subscriptions\/me\/torrents\/(\d+)$/);
    if (delTorrentMatch && method === "DELETE") {
      const id = Number(delTorrentMatch[1]);
      myTorrents = myTorrents.filter((t) => t.id !== id);
      return new Response(null, { status: 204 });
    }

    // ── Personal Cloud Pool (302) & Storage Drivers ─────────────────────────
    if (pathname === "/api/config/play-agent/redirect-drivers" && method === "GET") {
      return json({ driverIds: ["ONE_ONE_FIVE", "QUARK"] });
    }
    if (pathname === "/api/storage/drivers" && method === "GET") {
      return json([
        {
          driverId: "ONE_ONE_FIVE",
          displayName: "115 网盘",
          description: "支持 302 直链秒传与多客户端扫码登录",
          configVersion: 1,
          capabilities: ["DIRECT_LINK"],
          authModes: [
            {
              mode: "OPEN_API",
              displayName: "开放平台扫码授权",
              description: "使用 115 App 扫码获取长期凭证",
              flows: ["QR"],
              secretFields: ["refreshToken"],
              verification: "VERIFIED",
              limitation: "",
            },
            {
              mode: "COOKIE",
              displayName: "Cookie 登录",
              description: "扫码或手动粘贴 115 Cookie",
              flows: ["QR", "MANUAL"],
              secretFields: ["cookie"],
              verification: "VERIFIED",
              limitation: "",
            },
          ],
          playbackCapability: "ORIGINAL_REDIRECT",
          playbackLimitation: "",
          requiresRootPath: false,
          requiresConfig: true,
          supportsRealtimeWatch: false,
          syncCredentialsToMediaByDefault: false,
          fields: [
            {
              key: "refreshToken",
              label: "Refresh Token",
              type: "PASSWORD",
              group: "AUTH",
              required: true,
              secret: true,
              placeholder: "扫码自动填充或手动输入",
              help: "",
              options: [],
              defaultValue: "",
              visibleInAuthModes: ["OPEN_API"],
            },
            {
              key: "cookie",
              label: "115 Cookie",
              type: "TEXTAREA",
              group: "AUTH",
              required: true,
              secret: true,
              placeholder: "UID=...; CID=...; SEID=...",
              help: "",
              options: [],
              defaultValue: "",
              visibleInAuthModes: ["COOKIE"],
            },
          ],
        },
        {
          driverId: "QUARK",
          displayName: "夸克网盘",
          description: "支持 302 直链",
          configVersion: 1,
          capabilities: ["DIRECT_LINK"],
          authModes: [
            {
              mode: "COOKIE",
              displayName: "扫码 / Cookie",
              description: "夸克 App 扫码或手动粘贴 Cookie",
              flows: ["QR", "MANUAL"],
              secretFields: ["cookie"],
              verification: "VERIFIED",
              limitation: "",
            },
          ],
          playbackCapability: "ORIGINAL_REDIRECT",
          playbackLimitation: "",
          requiresRootPath: false,
          requiresConfig: true,
          supportsRealtimeWatch: false,
          syncCredentialsToMediaByDefault: false,
          fields: [
            {
              key: "cookie",
              label: "夸克 Cookie",
              type: "TEXTAREA",
              group: "AUTH",
              required: true,
              secret: true,
              placeholder: "输入夸克 Cookie",
              help: "",
              options: [],
              defaultValue: "",
              visibleInAuthModes: ["COOKIE"],
            },
          ],
        },
      ]);
    }
    if (pathname === "/api/media/cloud-pool/me/drivers" && method === "GET") {
      return json([
        {
          driverId: "ONE_ONE_FIVE",
          driverName: "115 网盘",
          accounts: cloudAccountsByDriver["ONE_ONE_FIVE"] ?? [],
          maxAccountsPerUser: 3,
        },
        {
          driverId: "QUARK",
          driverName: "夸克网盘",
          accounts: cloudAccountsByDriver["QUARK"] ?? [],
          maxAccountsPerUser: 3,
        },
      ]);
    }
    if (pathname === "/api/media/cloud-pool/me/drivers/playback-issues" && method === "GET") {
      return json([]);
    }
    if (pathname === "/api/auth/me/personal-cloud-playback" && method === "PUT") {
      return new Response(null, { status: 204 });
    }
    const cloudCreateMatch = pathname.match(/^\/api\/media\/cloud-pool\/me\/drivers\/([^/]+)\/accounts$/);
    if (cloudCreateMatch && method === "POST") {
      const driverId = decodeURIComponent(cloudCreateMatch[1]);
      const created = {
        assetId: nextAssetId++,
        driverId,
        accountMask: `${driverId}-new***`,
        accountName: String(body.externalAccountName ?? `${driverId} 新账号`),
        status: "ACTIVE",
        healthStatus: "HEALTHY",
        statusText: "运行正常",
        lastCheckResult: "OK",
        lastCheckErrorCode: null,
        lastCheckMessage: null,
        isMyDefault: urlObj.searchParams.get("asDefault") === "true",
        shared: false,
        sharedScope: null,
        allowServerProxy: false,
        allowBackgroundTransfer: true,
        allowCacheCleanup: true,
        cacheBudgetBytes: null,
        availableBytes: null,
        usedBytes: null,
        capacityTotalBytes: null,
        savedFileCount: 0,
        activeSessions: 0,
        maxConcurrentSessions: 2,
        credentialConfigured: true,
        credentialExpiresAt: null,
        authMode: String(body.authMode ?? "cookie"),
        targetRootId: typeof body.targetRootId === "string" ? body.targetRootId : null,
        targetRootName: typeof body.targetRootPath === "string" ? body.targetRootPath : "/",
        blockedReasons: [],
      };
      cloudAccountsByDriver[driverId] = [...(cloudAccountsByDriver[driverId] ?? []), created];
      return json(created);
    }
    const cloudAccountActionMatch = pathname.match(
      /^\/api\/media\/cloud-pool\/me\/drivers\/([^/]+)\/accounts\/(\d+)(?:\/([^/]+))?$/,
    );
    if (cloudAccountActionMatch) {
      const driverId = decodeURIComponent(cloudAccountActionMatch[1]);
      const assetId = Number(cloudAccountActionMatch[2]);
      const action = cloudAccountActionMatch[3];
      const list = cloudAccountsByDriver[driverId] ?? [];
      const acc = list.find((item) => item.assetId === assetId);
      if (!action && method === "DELETE") {
        cloudAccountsByDriver[driverId] = list.filter((item) => item.assetId !== assetId);
        return new Response(null, { status: 204 });
      }
      if (!action && method === "PUT" && acc) {
        if (typeof body.targetRootPath === "string") acc.targetRootName = body.targetRootPath;
        if (typeof body.targetRootId === "string") acc.targetRootId = body.targetRootId;
        return json(acc);
      }
      if (action === "check" && method === "POST" && acc) {
        acc.lastCheckResult = "OK";
        acc.lastCheckMessage = "Mock 连通性校验成功";
        return json(acc);
      }
      if (action === "enable" && method === "POST" && acc) {
        acc.status = "ACTIVE";
        return new Response(null, { status: 204 });
      }
      if (action === "disable" && method === "POST" && acc) {
        acc.status = "DISABLED";
        return new Response(null, { status: 204 });
      }
      if (action === "directories" && method === "GET") {
        return json([
          { id: "dir-movies", name: "电影缓存", path: "/电影缓存", hasChildren: false },
          { id: "dir-nexo", name: "YiYi播放缓存", path: "/YiYi播放缓存", hasChildren: false },
        ]);
      }
      if (action === "target-root-path" && method === "GET") {
        return json({ path: (acc?.targetRootName as string) || "/" });
      }
      if (action === "sessions" && method === "GET") {
        return json([]);
      }
    }
    if (pathname.startsWith("/api/storage/") && pathname.endsWith("/start") && method === "POST") {
      qrPollCounter = 0;
      return json({
        sessionId: "mock-qr-session-1",
        status: "waiting",
        qrContent: "https://example.com/mock-qr-login",
        pollIntervalMs: 500,
      });
    }
    if (pathname.startsWith("/api/storage/") && pathname.endsWith("/poll") && method === "POST") {
      qrPollCounter += 1;
      if (qrPollCounter >= 2) {
        return json({
          status: "confirmed",
          accountLabel: "扫码测试账号",
          credentials: { refreshToken: "mock-refresh-token", cookie: "mock-cookie" },
        });
      }
      return json({ status: "waiting" });
    }
    if (pathname.startsWith("/api/storage/") && pathname.endsWith("/cancel") && method === "POST") {
      return new Response(null, { status: 204 });
    }

    // ── Checkin & Renewal ───────────────────────────────────────────────────
    if (pathname === "/api/auth/me/checkin" && method === "GET") {
      return json(demoCheckinCalendar());
    }
    if (pathname === "/api/auth/me/checkin/captcha" && method === "GET") {
      return json({
        question: "7 + 8 = ?",
        token: "mock-captcha-15",
        expiresAt: new Date(Date.now() + 180_000).toISOString(),
      });
    }
    if (pathname === "/api/auth/me/checkin" && method === "POST") {
      if (String(body.captchaAnswer ?? "").trim() !== "15") {
        return json({ message: "验证码计算结果不正确" }, 400);
      }
      checkedInToday = true;
      balance += 15;
      return json({ checkedIn: true, reward: 15, balance, date: new Date().toISOString().slice(0, 10) });
    }
    if (pathname === "/api/auth/me/renewal-benefits" && method === "GET") {
      return json({
        cumulativeRenewEnabled: true,
        cumulativeRenewThresholdSeconds: 36000,
        cumulativeRenewExtendDays: 7,
        accumulatedSeconds: 21600,
        pointsAutoRenewEnabled: false,
        pointsRenewEnabled: true,
        pointsRenewCost: 100,
        pointsRenewDays: 15,
        balance,
      });
    }
    if (pathname === "/api/auth/me/renew" && method === "POST") {
      expiresAt = new Date(Date.parse(expiresAt) + 30 * 86400_000).toISOString();
      return json({ userId: 1001, extendedByDays: 30, newExpiresAt: expiresAt });
    }
    if (pathname === "/api/auth/me/renewal-benefits/exchange" && method === "POST") {
      if (balance < 100) {
        return json({ message: "积分不足" }, 400);
      }
      balance -= 100;
      expiresAt = new Date(Date.parse(expiresAt) + 15 * 86400_000).toISOString();
      return json({ expiresAt, pointsCost: 100, durationDays: 15, balance });
    }

    // ── Traffic ─────────────────────────────────────────────────────────────
    if (pathname === "/api/auth/me/traffic-quota" && method === "GET") {
      return json(demoTrafficQuota());
    }
    if (pathname === "/api/auth/me/traffic/routes" && method === "GET") {
      return json([
        { routeType: "NODE", routeKey: "node-hk-01", nodeId: "香港主力直连", bytesSent: 98 * 1024 * 1024 * 1024 },
        { routeType: "MANUAL", routeKey: "2", nodeId: "新加坡备用线路", bytesSent: 44 * 1024 * 1024 * 1024 },
      ]);
    }

    // ── Watch & Favorites ───────────────────────────────────────────────────
    if (pathname === "/api/auth/me/watch-history" && method === "GET") {
      return json(watchHistory);
    }
    if (pathname.startsWith("/api/auth/me/watch-history/") && method === "DELETE") {
      const id = Number(pathname.split("/").pop());
      watchHistory = watchHistory.filter((item) => item.id !== id);
      return new Response(null, { status: 204 });
    }
    if (pathname === "/api/auth/me/activity-log/summary" && method === "GET") {
      return json({ userId: 1001, from: null, to: null, totalWatchedMs: 86_400_000, activeWatchedMs: 0, activePlaybacks: [] });
    }
    if (pathname === "/api/auth/me/favorites" && method === "GET") {
      return json(favoriteItems, 200, { "X-Favorites-Limit": "100" });
    }
    if (pathname.startsWith("/api/auth/me/favorites/") && method === "DELETE") {
      const id = decodeURIComponent(pathname.split("/").pop() ?? "");
      favoriteItems = favoriteItems.filter((item) => item.itemId !== id);
      return new Response(null, { status: 204 });
    }

    // ── Invitations ─────────────────────────────────────────────────────────
    if (pathname === "/api/auth/me/invitations/settings" && method === "GET") {
      return json({ enabled: true, codeExpiresInDays: 7, accountDurationDays: 30 });
    }
    if (pathname === "/api/auth/me/invitations" && method === "GET") {
      return json({
        remainingQuota,
        quotaExpiresAt: null,
        quotaBuckets: [{ remainingQuota, expiresAt: null }],
        generatedCodeCount: inviteCodes.length,
        successfulInviteCount: 1,
        availableCodes: inviteCodes,
        recentInvites: [{ userId: 2001, username: "alice", createdAt: "2026-06-01T12:00:00Z" }],
      });
    }
    if (pathname === "/api/auth/me/invitations/tree" && method === "GET") {
      return json([
        { userId: 1001, username: "demo", avatarUrl: null, enabled: true, expiresAt, inviterUserId: null, inviterUsername: null, depth: 0, invitedAt: null },
        { userId: 2001, username: "alice", avatarUrl: null, enabled: true, expiresAt, inviterUserId: 1001, inviterUsername: "demo", depth: 1, invitedAt: "2026-06-01T12:00:00Z" },
      ]);
    }
    if (pathname === "/api/auth/me/invitations/codes" && method === "POST") {
      if (remainingQuota <= 0) {
        return json({ message: "可用邀请配额不足" }, 400);
      }
      remainingQuota -= 1;
      const code = `YIYI-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const id = inviteCodes.length + 1;
      inviteCodes = [{ id, code, expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(), createdAt: new Date().toISOString() }, ...inviteCodes];
      return json({ id, code, registerPath: `/#/register?code=${code}` });
    }

    // ── Libraries ───────────────────────────────────────────────────────────
    if (pathname === "/api/auth/me/media-libraries" && method === "GET") {
      return json([
        { mediaLibraryId: 1, mediaLibraryName: "电影", hidden: false, sortOrder: 1 },
        { mediaLibraryId: 2, mediaLibraryName: "剧集", hidden: false, sortOrder: 2 },
        { mediaLibraryId: 3, mediaLibraryName: "纪录片", hidden: true, sortOrder: 3 },
      ]);
    }
    if (pathname === "/api/auth/me/media-libraries" && method === "PUT") {
      return new Response(null, { status: 204 });
    }

    return json({ message: `Mock route not implemented: ${method} ${pathname}` }, 404);
  };

  return mockFetch as typeof globalThis.fetch;
}

export function createCinemaMockFetch(): typeof globalThis.fetch {
  return createMockPortalFetch({ systemName: "NOIR CINEMA (Mock)" });
}
