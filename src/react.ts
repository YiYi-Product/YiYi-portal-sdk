import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { PortalClient } from "./client.js";
import { YiYiApiError } from "./errors.js";
import type { WebPlayerClient } from "./player.js";
import type {
  ActivityLogSummary,
  AppleTvInstallation,
  AppleTvLine,
  AppleTvModuleResponse,
  ApprovalSession,
  ApprovalStatusResponse,
  AuthenticatedSession,
  CheckinCalendarResponse,
  CheckinCaptchaResponse,
  CloudPlaybackIssue,
  CreateMyCloudAccountInput,
  DriverDescriptor,
  EmbyClientConfig,
  FavoritesResult,
  GoogleLoginInput,
  ImportAppList,
  InvitationSettingsResponse,
  InvitationTreeNode,
  MfaChallenge,
  MyDriverAccountsView,
  MyInvitationInfoResponse,
  MySessionRow,
  PasswordResetMethod,
  PlayAgentServer,
  PortalBootstrap,
  PortalOverview,
  PortalSubscriptionOverview,
  PortalUser,
  RenewalBenefitsResponse,
  SecurityState,
  ServerLatencyResult,
  SubmitSubscriptionInput,
  SubmitTorrentInput,
  TelegramWidgetPayload,
  TrafficQuotaStatus,
  TrafficRouteUsage,
  UpdateMyCloudAccountInput,
  UserMediaLibraryPreference,
  UserPortalProfile,
  WatchHistoryItem,
} from "./types.js";

interface PortalContextValue {
  client: PortalClient;
  user: PortalUser | null;
  token: string | null;
  syncSession: () => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export interface PortalProviderProps {
  client: PortalClient;
  children: ReactNode;
}

export function PortalProvider({ client, children }: PortalProviderProps) {
  const [token, setToken] = useState<string | null>(() => client.getToken());
  const [user, setUser] = useState<PortalUser | null>(() => client.getUser());

  const syncSession = useCallback(() => {
    setToken(client.getToken());
    setUser(client.getUser());
  }, [client]);

  useEffect(() => {
    syncSession();
  }, [syncSession]);

  const value = useMemo<PortalContextValue>(
    () => ({ client, user, token, syncSession }),
    [client, user, token, syncSession],
  );

  return createElement(PortalContext.Provider, { value }, children);
}

export function usePortalContext(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error("usePortalClient / portal hooks must be used inside <PortalProvider>");
  }
  return ctx;
}

export function usePortalClient(): PortalClient {
  return usePortalContext().client;
}

function toApiError(error: unknown): YiYiApiError {
  if (error instanceof YiYiApiError) return error;
  if (error instanceof Error) {
    return new YiYiApiError({ status: 0, message: error.message, raw: error });
  }
  return new YiYiApiError({ status: 0, message: String(error), raw: error });
}

// ── usePortalBootstrap ──────────────────────────────────────────────────────
export function usePortalBootstrap() {
  const client = usePortalClient();
  const [data, setData] = useState<PortalBootstrap | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await client.bootstrap();
      setData(next);
      return next;
    } catch (err) {
      const apiErr = toApiError(err);
      setError(apiErr);
      return null;
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}

// ── useAuthSession ──────────────────────────────────────────────────────────
export function useAuthSession() {
  const { client, user, token, syncSession } = usePortalContext();
  const [verifying, setVerifying] = useState<boolean>(false);

  const verifySession = useCallback(async () => {
    if (!client.getToken()) {
      syncSession();
      return null;
    }
    setVerifying(true);
    try {
      const info = await client.me.getSessionInfo();
      syncSession();
      return info;
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.isUnauthorized) {
        client.clearSession();
        syncSession();
      }
      return null;
    } finally {
      setVerifying(false);
    }
  }, [client, syncSession]);

  const logout = useCallback(async () => {
    await client.auth.logout();
    syncSession();
  }, [client, syncSession]);

  return {
    token,
    user,
    authenticated: Boolean(token),
    verifying,
    syncSession,
    verifySession,
    logout,
  };
}

// ── useLoginFlow ────────────────────────────────────────────────────────────
export type LoginFlowStage = "idle" | "pending_approval" | "mfa_required" | "authenticated";

export function useLoginFlow(onAuthenticated?: (session: AuthenticatedSession) => void) {
  const { client, syncSession } = usePortalContext();
  const [stage, setStage] = useState<LoginFlowStage>("idle");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);
  const [approval, setApproval] = useState<ApprovalSession | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatusResponse | null>(null);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);
  const pollAbortRef = useRef<AbortController | null>(null);

  const cancelPolling = useCallback(() => {
    pollAbortRef.current?.abort();
    pollAbortRef.current = null;
  }, []);

  useEffect(() => cancelPolling, [cancelPolling]);

  const finishAuth = useCallback(
    (session: AuthenticatedSession) => {
      cancelPolling();
      setApproval(null);
      setApprovalStatus(null);
      setMfaChallenge(null);
      setError(null);
      setStage("authenticated");
      syncSession();
      onAuthenticated?.(session);
      return session;
    },
    [cancelPolling, onAuthenticated, syncSession],
  );

  const startApprovalPolling = useCallback(
    (nextApproval: ApprovalSession) => {
      cancelPolling();
      setApproval(nextApproval);
      setApprovalStatus(null);
      setMfaChallenge(null);
      setStage("pending_approval");
      const controller = new AbortController();
      pollAbortRef.current = controller;

      void client.auth
        .waitForApproval(nextApproval, {
          signal: controller.signal,
          onStatus: (st) => setApprovalStatus(st),
        })
        .then((session) => {
          finishAuth(session);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          setError(toApiError(err));
          setStage("idle");
        });
    },
    [cancelPolling, client, finishAuth],
  );

  const loginWithPassword = useCallback(
    async (username: string, password: string) => {
      setSubmitting(true);
      setError(null);
      try {
        const result = await client.auth.login(username, password);
        if (result.status === "authenticated") {
          finishAuth({ accessToken: result.accessToken, user: result.user });
        } else if (result.status === "pending_approval") {
          startApprovalPolling({
            approvalId: result.approvalId,
            approvalSecret: result.approvalSecret,
            expiresAt: result.expiresAt,
            message: result.message,
          });
        } else {
          setMfaChallenge({
            mfaRequired: result.mfaRequired,
            mfaTicket: result.mfaTicket,
            message: result.message,
          });
          setStage("mfa_required");
        }
        return result;
      } catch (err) {
        const apiErr = toApiError(err);
        setError(apiErr);
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, finishAuth, startApprovalPolling],
  );

  const submitMfa = useCallback(
    async (code: string) => {
      if (!mfaChallenge) return null;
      setSubmitting(true);
      setError(null);
      try {
        const session = await client.auth.verifyMfa(mfaChallenge.mfaTicket, code);
        return finishAuth(session);
      } catch (err) {
        const apiErr = toApiError(err);
        setError(apiErr);
        if (apiErr.isMfaAttemptsExceeded || apiErr.status === 400) {
          setMfaChallenge(null);
          setStage("idle");
        }
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, finishAuth, mfaChallenge],
  );

  const resendApproval = useCallback(async () => {
    if (!approval) return false;
    setError(null);
    try {
      const res = await client.auth.resendApproval(approval);
      return res.resent;
    } catch (err) {
      setError(toApiError(err));
      return false;
    }
  }, [approval, client]);

  const loginWithGoogle = useCallback(
    async (input: GoogleLoginInput) => {
      setSubmitting(true);
      setError(null);
      try {
        return finishAuth(await client.auth.loginWithGoogle(input));
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, finishAuth],
  );

  const loginWithTelegramWidget = useCallback(
    async (payload: TelegramWidgetPayload) => {
      setSubmitting(true);
      setError(null);
      try {
        return finishAuth(await client.auth.loginWithTelegramWidget(payload));
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, finishAuth],
  );

  const startTelegramLogin = useCallback(
    async (telegramId: string) => {
      setSubmitting(true);
      setError(null);
      try {
        const pending = await client.auth.startTelegramLogin(telegramId);
        startApprovalPolling(pending);
        return pending;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, startApprovalPolling],
  );

  const loginWithTelegramMiniApp = useCallback(
    async (initData?: string) => {
      setSubmitting(true);
      setError(null);
      try {
        return finishAuth(await client.auth.loginWithTelegramMiniApp(initData));
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, finishAuth],
  );

  const reset = useCallback(() => {
    cancelPolling();
    setStage("idle");
    setApproval(null);
    setApprovalStatus(null);
    setMfaChallenge(null);
    setError(null);
  }, [cancelPolling]);

  return {
    stage,
    submitting,
    error,
    approval,
    approvalStatus,
    mfaChallenge,
    loginWithPassword,
    submitMfa,
    resendApproval,
    loginWithGoogle,
    loginWithTelegramWidget,
    startTelegramLogin,
    loginWithTelegramMiniApp,
    reset,
  };
}

// ── useRegisterFlow ─────────────────────────────────────────────────────────
export function useRegisterFlow(onAuthenticated?: (session: AuthenticatedSession) => void) {
  const { client, syncSession } = usePortalContext();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const wrap = useCallback(
    async <T,>(fn: () => Promise<T>, syncOnComplete = false): Promise<T | null> => {
      setSubmitting(true);
      setError(null);
      try {
        const result = await fn();
        if (syncOnComplete) {
          syncSession();
          onAuthenticated?.(result as unknown as AuthenticatedSession);
        }
        return result;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [onAuthenticated, syncSession],
  );

  return {
    submitting,
    error,
    clearError: () => setError(null),
    startEmail: (input: Parameters<PortalClient["register"]["startEmail"]>[0]) =>
      wrap(() => client.register.startEmail(input)),
    verifyEmail: (input: Parameters<PortalClient["register"]["verifyEmail"]>[0]) =>
      wrap(() => client.register.verifyEmail(input), true),
    activateExisting: (input: Parameters<PortalClient["register"]["activateExisting"]>[0]) =>
      wrap(() => client.register.activateExisting(input), true),
    startRecovery: (input: Parameters<PortalClient["register"]["startRecovery"]>[0]) =>
      wrap(() => client.register.startRecovery(input)),
    completeRecovery: (input: Parameters<PortalClient["register"]["completeRecovery"]>[0]) =>
      wrap(() => client.register.completeRecovery(input), true),
    startTelegram: (input: Parameters<PortalClient["register"]["startTelegram"]>[0]) =>
      wrap(() => client.register.startTelegram(input)),
    verifyTelegram: (input: Parameters<PortalClient["register"]["verifyTelegram"]>[0]) =>
      wrap(() => client.register.verifyTelegram(input), true),
    startTelegramRecovery: (telegramId: string) =>
      wrap(() => client.register.startTelegramRecovery(telegramId)),
  };
}

// ── usePasswordResetFlow ────────────────────────────────────────────────────
export type PasswordResetStage = "username" | "method" | "verify" | "reset" | "done";

export function usePasswordResetFlow() {
  const client = usePortalClient();
  const [stage, setStage] = useState<PasswordResetStage>("username");
  const [username, setUsername] = useState("");
  const [methods, setMethods] = useState<PasswordResetMethod[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<PasswordResetMethod | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const requestMethods = useCallback(
    async (name: string) => {
      setSubmitting(true);
      setError(null);
      try {
        const res = await client.passwordReset.requestMethods(name.trim());
        setUsername(name.trim());
        setMethods(res.methods);
        setStage("method");
        return res.methods;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client],
  );

  const sendCode = useCallback(
    async (method: PasswordResetMethod) => {
      setSubmitting(true);
      setError(null);
      try {
        await client.passwordReset.sendCode(username, method);
        setSelectedMethod(method);
        setStage("verify");
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [client, username],
  );

  const verifyCode = useCallback(
    async (code: string) => {
      setSubmitting(true);
      setError(null);
      try {
        const res = await client.passwordReset.verifyCode(username, code.trim());
        setResetToken(res.resetToken);
        setStage("reset");
        return res.resetToken;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, username],
  );

  const completeReset = useCallback(
    async (newPassword: string) => {
      if (!resetToken) return false;
      setSubmitting(true);
      setError(null);
      try {
        await client.passwordReset.reset(resetToken, newPassword);
        setStage("done");
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [client, resetToken],
  );

  const reset = useCallback(() => {
    setStage("username");
    setUsername("");
    setMethods([]);
    setSelectedMethod(null);
    setResetToken(null);
    setError(null);
  }, []);

  return {
    stage,
    username,
    methods,
    selectedMethod,
    submitting,
    error,
    requestMethods,
    sendCode,
    verifyCode,
    completeReset,
    reset,
  };
}

// ── usePortalOverview ───────────────────────────────────────────────────────
export function usePortalOverview() {
  const client = usePortalClient();
  const [overview, setOverview] = useState<PortalOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await client.me.getOverview();
      setOverview(next);
      return next;
    } catch (err) {
      const apiErr = toApiError(err);
      setError(apiErr);
      return null;
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { overview, loading, error, reload };
}

// ── useCheckin ──────────────────────────────────────────────────────────────
export function useCheckin() {
  const client = usePortalClient();
  const [calendar, setCalendar] = useState<CheckinCalendarResponse | null>(null);
  const [captcha, setCaptcha] = useState<CheckinCaptchaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(
    async (year?: number, month?: number) => {
      setLoading(true);
      setError(null);
      try {
        const next = await client.checkin.getCalendar(year, month);
        setCalendar(next);
        return next;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setLoading(false);
      }
    },
    [client],
  );

  const loadCaptcha = useCallback(async () => {
    setError(null);
    try {
      const next = await client.checkin.getCaptcha();
      setCaptcha(next);
      return next;
    } catch (err) {
      setError(toApiError(err));
      return null;
    }
  }, [client]);

  const submit = useCallback(
    async (answer: string) => {
      if (!captcha) return null;
      setSubmitting(true);
      setError(null);
      try {
        const res = await client.checkin.submit(captcha.token, answer.trim());
        setCaptcha(null);
        await reload(calendar?.year, calendar?.month);
        return res;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [calendar?.month, calendar?.year, captcha, client, reload],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return { calendar, captcha, loading, submitting, error, reload, loadCaptcha, submit };
}

// ── useRenewal ──────────────────────────────────────────────────────────────
export function useRenewal() {
  const client = usePortalClient();
  const [benefits, setBenefits] = useState<RenewalBenefitsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await client.renewal.getBenefits();
      setBenefits(next);
      return next;
    } catch (err) {
      setError(toApiError(err));
      return null;
    } finally {
      setLoading(false);
    }
  }, [client]);

  const redeemCode = useCallback(
    async (code: string) => {
      setSubmitting(true);
      setError(null);
      try {
        const res = await client.renewal.redeemCode(code);
        await reload();
        return res;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, reload],
  );

  const exchangePoints = useCallback(async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await client.renewal.exchangePoints();
      await reload();
      return res;
    } catch (err) {
      setError(toApiError(err));
      return null;
    } finally {
      setSubmitting(false);
    }
  }, [client, reload]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { benefits, loading, submitting, error, reload, redeemCode, exchangePoints };
}

// ── useClients ──────────────────────────────────────────────────────────────
export function useClients() {
  const client = usePortalClient();
  const [embyConfig, setEmbyConfig] = useState<EmbyClientConfig | null>(null);
  const [importApps, setImportApps] = useState<ImportAppList | null>(null);
  const [latencies, setLatencies] = useState<Record<string, ServerLatencyResult>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfg, apps] = await Promise.all([
        client.clients.getEmbyConfig(),
        client.clients.getImportApps().catch(() => null),
      ]);
      setEmbyConfig(cfg);
      setImportApps(apps);
    } catch (err) {
      setError(toApiError(err));
    } finally {
      setLoading(false);
    }
  }, [client]);

  const probeLatencies = useCallback(async () => {
    if (!embyConfig) return;
    const entries = await Promise.all(
      embyConfig.servers.map(async (srv) => {
        const result = await client.clients.probeServerLatency(srv.url);
        return [srv.url, result] as const;
      }),
    );
    setLatencies(Object.fromEntries(entries));
  }, [client, embyConfig]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    embyConfig,
    importApps,
    latencies,
    loading,
    error,
    reload,
    probeLatencies,
    buildSafeImportUrl: client.clients.buildSafeImportUrl,
  };
}

// ── useTraffic ──────────────────────────────────────────────────────────────
export function useTraffic(period: "DAY" | "WEEK" | "MONTH" = "MONTH") {
  const client = usePortalClient();
  const [quota, setQuota] = useState<TrafficQuotaStatus | null>(null);
  const [routes, setRoutes] = useState<TrafficRouteUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [q, r] = await Promise.all([
        client.traffic.getQuota(),
        client.traffic.getRouteUsage(period),
      ]);
      setQuota(q);
      setRoutes(r);
    } catch (err) {
      setError(toApiError(err));
    } finally {
      setLoading(false);
    }
  }, [client, period]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { quota, routes, loading, error, reload };
}

// ── useWatchAndFavorites ────────────────────────────────────────────────────
export function useWatchAndFavorites(historyLimit = 50) {
  const client = usePortalClient();
  const [history, setHistory] = useState<WatchHistoryItem[]>([]);
  const [favorites, setFavorites] = useState<FavoritesResult>({
    items: [],
    limit: null,
    truncated: false,
  });
  const [summary, setSummary] = useState<ActivityLogSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hist, favs, sum] = await Promise.all([
        client.watch.getHistory(historyLimit),
        client.watch.getFavorites(),
        client.watch.getActivitySummary().catch(() => null),
      ]);
      setHistory(hist);
      setFavorites(favs);
      setSummary(sum);
    } catch (err) {
      setError(toApiError(err));
    } finally {
      setLoading(false);
    }
  }, [client, historyLimit]);

  const deleteHistoryItem = useCallback(
    async (historyId: number) => {
      await client.watch.deleteHistory(historyId);
      setHistory((prev) => prev.filter((item) => item.id !== historyId));
    },
    [client],
  );

  const removeFavorite = useCallback(
    async (itemId: string) => {
      await client.watch.removeFavorite(itemId);
      setFavorites((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.itemId !== itemId),
      }));
    },
    [client],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return { history, favorites, summary, loading, error, reload, deleteHistoryItem, removeFavorite };
}

// ── useInvitations ──────────────────────────────────────────────────────────
export function useInvitations() {
  const client = usePortalClient();
  const [settings, setSettings] = useState<InvitationSettingsResponse | null>(null);
  const [info, setInfo] = useState<MyInvitationInfoResponse | null>(null);
  const [tree, setTree] = useState<InvitationTreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, i, t] = await Promise.all([
        client.invitations.getSettings(),
        client.invitations.getInfo(),
        client.invitations.getTree().catch(() => []),
      ]);
      setSettings(s);
      setInfo(i);
      setTree(t);
    } catch (err) {
      setError(toApiError(err));
    } finally {
      setLoading(false);
    }
  }, [client]);

  const createCode = useCallback(
    async (note?: string) => {
      setCreating(true);
      setError(null);
      try {
        const created = await client.invitations.createCode(note);
        await reload();
        return created;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setCreating(false);
      }
    },
    [client, reload],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return { settings, info, tree, loading, creating, error, reload, createCode };
}

// ── useAccountSecurity ──────────────────────────────────────────────────────
export function useAccountSecurity() {
  const client = usePortalClient();
  const [profile, setProfile] = useState<UserPortalProfile | null>(null);
  const [sessions, setSessions] = useState<MySessionRow[]>([]);
  const [security, setSecurity] = useState<SecurityState | null>(null);
  const [libraries, setLibraries] = useState<UserMediaLibraryPreference[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, s, sec, libs] = await Promise.all([
        client.me.getProfile(),
        client.sessions.list(),
        client.security.getState(),
        client.libraries.list().catch(() => []),
      ]);
      setProfile(p);
      setSessions(s);
      setSecurity(sec);
      setLibraries(libs);
    } catch (err) {
      setError(toApiError(err));
    } finally {
      setLoading(false);
    }
  }, [client]);

  const enableTg2fa = useCallback(
    async (input: { password?: string; code?: string } = {}) => {
      setBusy(true);
      setError(null);
      try {
        const res = await client.security.enableTg2fa(input);
        await reload();
        return res;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client, reload],
  );

  const requestDisableTg2fa = useCallback(
    async (input?: { password?: string; code?: string }) => {
      setBusy(true);
      setError(null);
      try {
        const res = await client.security.requestDisableTg2fa(input);
        return res;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client],
  );

  const requestTelegramRebind = useCallback(
    async (password: string, telegramUserId: string) => {
      setBusy(true);
      setError(null);
      try {
        return await client.security.requestTelegramRebind(password, telegramUserId);
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client],
  );

  const revokeSession = useCallback(
    async (sessionId: number) => {
      setBusy(true);
      setError(null);
      try {
        await client.sessions.revoke(sessionId);
        setSessions((prev) => prev.filter((item) => item.id !== sessionId));
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [client],
  );

  const revokeOtherSessions = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await client.sessions.revokeOthers();
      await reload();
      return res;
    } catch (err) {
      setError(toApiError(err));
      return null;
    } finally {
      setBusy(false);
    }
  }, [client, reload]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    profile,
    sessions,
    security,
    libraries,
    loading,
    busy,
    error,
    reload,
    enableTg2fa,
    requestDisableTg2fa,
    requestTelegramRebind,
    revokeSession,
    revokeOtherSessions,
  };
}

// ── useAppleTv ──────────────────────────────────────────────────────────────
export function useAppleTv() {
  const client = usePortalClient();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [lines, setLines] = useState<AppleTvLine[]>([]);
  const [installations, setInstallations] = useState<AppleTvInstallation[]>([]);
  const [lastIssued, setLastIssued] = useState<AppleTvModuleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const avail = await client.appletv.getAvailability().catch(() => ({ available: false }));
      setAvailable(avail.available === true);
      if (!avail.available) {
        setLines([]);
        setInstallations([]);
        return;
      }
      const [lineRes, instRes] = await Promise.all([
        client.appletv.getLines().catch(() => ({ lines: [] })),
        client.appletv.listInstallations().catch(() => []),
      ]);
      setLines(lineRes.lines ?? []);
      setInstallations(instRes);
    } catch (err) {
      setError(toApiError(err));
    } finally {
      setLoading(false);
    }
  }, [client]);

  const issueModule = useCallback(
    async (input?: { label?: string; lineId?: string }) => {
      setSubmitting(true);
      setError(null);
      try {
        const res = await client.appletv.issueModule(input);
        setLastIssued(res);
        await reload();
        return res;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, reload],
  );

  const revokeInstallation = useCallback(
    async (installationId: number) => {
      setSubmitting(true);
      setError(null);
      try {
        await client.appletv.revokeInstallation(installationId);
        setInstallations((prev) => prev.filter((item) => item.installationId !== installationId));
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [client],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    available,
    lines,
    installations,
    lastIssued,
    loading,
    submitting,
    error,
    reload,
    issueModule,
    revokeInstallation,
    buildModuleUrl: client.appletv.buildModuleUrl,
  };
}

// ── useSubscriptions ────────────────────────────────────────────────────────
export function useSubscriptions() {
  const client = usePortalClient();
  const [overview, setOverview] = useState<PortalSubscriptionOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await client.subscriptions.getOverview();
      setOverview(next);
      return next;
    } catch (err) {
      setError(toApiError(err));
      return null;
    } finally {
      setLoading(false);
    }
  }, [client]);

  const submit = useCallback(
    async (input: SubmitSubscriptionInput) => {
      setSubmitting(true);
      setError(null);
      try {
        const res = await client.subscriptions.submit(input);
        await reload();
        return res;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, reload],
  );

  const withdraw = useCallback(
    async (id: number) => {
      setSubmitting(true);
      setError(null);
      try {
        await client.subscriptions.withdraw(id);
        await reload();
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [client, reload],
  );

  const submitTorrent = useCallback(
    async (input: SubmitTorrentInput) => {
      setSubmitting(true);
      setError(null);
      try {
        const res = await client.subscriptions.submitTorrent(input);
        await reload();
        return res;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [client, reload],
  );

  const withdrawTorrent = useCallback(
    async (id: number) => {
      setSubmitting(true);
      setError(null);
      try {
        await client.subscriptions.withdrawTorrent(id);
        await reload();
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [client, reload],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    overview,
    loading,
    submitting,
    error,
    reload,
    search: client.subscriptions.search,
    checkLibrary: client.subscriptions.checkLibrary,
    getSeasonEpisodes: client.subscriptions.getSeasonEpisodes,
    parseTorrent: client.subscriptions.parseTorrent,
    submit,
    withdraw,
    submitTorrent,
    withdrawTorrent,
  };
}

// ── useCloudPool ────────────────────────────────────────────────────────────
export function useCloudPool() {
  const client = usePortalClient();
  const [groups, setGroups] = useState<MyDriverAccountsView[]>([]);
  const [drivers, setDrivers] = useState<DriverDescriptor[]>([]);
  const [redirectDriverIds, setRedirectDriverIds] = useState<string[] | null>(null);
  const [issues, setIssues] = useState<CloudPlaybackIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [myGroups, storageDrivers, redirectDrivers, playbackIssues] = await Promise.all([
        client.cloud.listMyDrivers(),
        client.cloud.getStorageDrivers().catch(() => [] as DriverDescriptor[]),
        client.cloud.getRedirectDrivers().catch(() => null),
        client.cloud.getPlaybackIssues().catch(() => [] as CloudPlaybackIssue[]),
      ]);
      setGroups(myGroups);
      setDrivers(storageDrivers);
      setRedirectDriverIds(redirectDrivers);
      setIssues(playbackIssues);
    } catch (err) {
      setError(toApiError(err));
    } finally {
      setLoading(false);
    }
  }, [client]);

  const createAccount = useCallback(
    async (driverId: string, input: CreateMyCloudAccountInput) => {
      setBusy(true);
      setError(null);
      try {
        const created = await client.cloud.createAccount(driverId, input);
        await reload();
        return created;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client, reload],
  );

  const updateAccount = useCallback(
    async (driverId: string, assetId: number | string, input: UpdateMyCloudAccountInput) => {
      setBusy(true);
      setError(null);
      try {
        const updated = await client.cloud.updateAccount(driverId, assetId, input);
        await reload();
        return updated;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client, reload],
  );

  const checkAccount = useCallback(
    async (driverId: string, assetId: number | string) => {
      setBusy(true);
      setError(null);
      try {
        const checked = await client.cloud.checkAccount(driverId, assetId);
        await reload();
        return checked;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client, reload],
  );

  const enableAccount = useCallback(
    async (driverId: string, assetId: number | string) => {
      setBusy(true);
      setError(null);
      try {
        await client.cloud.enableAccount(driverId, assetId);
        await reload();
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [client, reload],
  );

  const disableAccount = useCallback(
    async (driverId: string, assetId: number | string) => {
      setBusy(true);
      setError(null);
      try {
        await client.cloud.disableAccount(driverId, assetId);
        await reload();
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [client, reload],
  );

  const deleteAccount = useCallback(
    async (driverId: string, assetId: number | string) => {
      setBusy(true);
      setError(null);
      try {
        await client.cloud.deleteAccount(driverId, assetId);
        await reload();
        return true;
      } catch (err) {
        setError(toApiError(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [client, reload],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    groups,
    drivers,
    redirectDriverIds,
    issues,
    loading,
    busy,
    error,
    reload,
    createAccount,
    updateAccount,
    checkAccount,
    enableAccount,
    disableAccount,
    deleteAccount,
    listDirectories: client.cloud.listDirectories,
    getTargetRootPath: client.cloud.getTargetRootPath,
    listAccountSessions: client.cloud.listAccountSessions,
    enablePersonalPlayback: client.cloud.enablePersonalPlayback,
    startQrAuth: client.cloud.startQrAuth,
    pollQrAuth: client.cloud.pollQrAuth,
    cancelQrAuth: client.cloud.cancelQrAuth,
    sendGuangyaSms: client.cloud.sendGuangyaSms,
    verifyGuangyaSms: client.cloud.verifyGuangyaSms,
    cancelGuangyaSms: client.cloud.cancelGuangyaSms,
  };
}

// ── useWebPlayer ────────────────────────────────────────────────────────────
export function useWebPlayer(initialServerUrl?: string) {
  const client = usePortalClient();
  const [config, setConfig] = useState<EmbyClientConfig | null>(null);
  const [servers, setServers] = useState<PlayAgentServer[]>([]);
  const [activeServer, setActiveServer] = useState<PlayAgentServer | null>(null);
  const [latencies, setLatencies] = useState<Record<string, ServerLatencyResult>>({});
  const [api, setApi] = useState<WebPlayerClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<YiYiApiError | null>(null);

  const connect = useCallback(
    async (preferredUrl?: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await client.player.connect(preferredUrl ?? initialServerUrl);
        setConfig(res.config);
        setServers(res.servers);
        setActiveServer(res.activeServer);
        setLatencies(res.latencies);
        setApi(res.api);
        return res;
      } catch (err) {
        setError(toApiError(err));
        return null;
      } finally {
        setLoading(false);
      }
    },
    [client, initialServerUrl],
  );

  const selectServer = useCallback(
    (serverUrl: string) => {
      const target = servers.find((s) => s.url === serverUrl);
      if (!target) return null;
      try {
        const nextApi = client.player.createClient(target.url, {
          webPlayerProof: config?.webPlayerProof ?? null,
        });
        setActiveServer(target);
        setApi(nextApi);
        return nextApi;
      } catch (err) {
        setError(toApiError(err));
        return null;
      }
    },
    [client, config?.webPlayerProof, servers],
  );

  useEffect(() => {
    void connect();
  }, [connect]);

  return {
    config,
    servers,
    activeServer,
    latencies,
    api,
    loading,
    error,
    reconnect: connect,
    selectServer,
  };
}
