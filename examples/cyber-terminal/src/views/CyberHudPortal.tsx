import { parseDeepLink, type PortalBootstrap } from "@yiyi/portal-sdk";
import {
  useAccountSecurity,
  useAuthSession,
  useCheckin,
  useClients,
  useInvitations,
  usePortalClient,
  usePortalOverview,
  useRenewal,
  useTraffic,
  useWatchAndFavorites,
} from "@yiyi/portal-sdk/react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  LogOut,
  Plus,
  ShieldCheck,
  Terminal,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { HudNativeModulePanel, type HudModuleId } from "../components/HudNativeModulePanel";

type HudTab = "overview" | "clients" | "archive" | "traffic" | "invite" | "account" | "modules";

interface LogEntry {
  id: number;
  ts: string;
  level: "INFO" | "OK" | "WARN" | "ERR";
  text: string;
}

const VALID_MODULES: HudModuleId[] = [
  "player",
  "subscriptions",
  "cloud",
  "appletv",
  "security",
  "sessions",
];

function asciiSignalBar(reachable: boolean, latencyMs: number | null): { bar: string; color: string } {
  if (!reachable || latencyMs == null) {
    return { bar: "[░░░░░] TIMEOUT", color: "text-alertHud" };
  }
  if (latencyMs <= 45) return { bar: `[█████] ${latencyMs}ms`, color: "text-matrix" };
  if (latencyMs <= 90) return { bar: `[████░] ${latencyMs}ms`, color: "text-matrix" };
  if (latencyMs <= 160) return { bar: `[███░░] ${latencyMs}ms`, color: "text-cyanHud" };
  if (latencyMs <= 280) return { bar: `[██░░░] ${latencyMs}ms`, color: "text-amberHud" };
  return { bar: `[█░░░░] ${latencyMs}ms`, color: "text-alertHud" };
}

function asciiPercentBar(percent: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const filled = Math.round(clamped / 5);
  return `[${"█".repeat(filled)}${"░".repeat(20 - filled)}] ${clamped}%`;
}

function fmtGiB(bytes: number | null | undefined): string {
  if (bytes == null) return "INF";
  const gib = bytes / (1024 * 1024 * 1024);
  return gib >= 1 ? `${gib.toFixed(1)}GiB` : `${(bytes / (1024 * 1024)).toFixed(0)}MiB`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "PERMANENT";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toISOString().slice(0, 10);
}

export function CyberHudPortal({ bootstrap }: { bootstrap: PortalBootstrap | null }) {
  const client = usePortalClient();
  const { user, logout } = useAuthSession();
  const deepLinks = useMemo(() => parseDeepLink(), []);

  const [tab, setTab] = useState<HudTab>(() => (deepLinks.tgBindToken ? "account" : "overview"));
  const [activeModule, setActiveModule] = useState<HudModuleId>("player");
  const [cmdInput, setCmdInput] = useState("");
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 1,
      ts: new Date().toTimeString().slice(0, 8),
      level: "OK",
      text: "SESSION LINKED // TYPE 'help' FOR INTERACTIVE COMMANDS",
    },
  ]);

  const overview = usePortalOverview();
  const checkin = useCheckin();
  const renewal = useRenewal();
  const clients = useClients();
  const watch = useWatchAndFavorites(30);
  const [trafficPeriod, setTrafficPeriod] = useState<"DAY" | "WEEK" | "MONTH">("MONTH");
  const traffic = useTraffic(trafficPeriod);
  const invites = useInvitations();
  const account = useAccountSecurity();

  // Forms
  const [captchaAns, setCaptchaAns] = useState("");
  const [renewCode, setRenewCode] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [importPw, setImportPw] = useState("");
  const [verifiedImportPw, setVerifiedImportPw] = useState<string | null>(null);
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [tg2faPw, setTg2faPw] = useState("");
  const [bindEmail, setBindEmail] = useState("");
  const [bindEmailCode, setBindEmailCode] = useState("");
  const [bindEmailSent, setBindEmailSent] = useState(false);
  const [bindTgId, setBindTgId] = useState("");
  const [bindTgCode, setBindTgCode] = useState("");
  const [bindTgSent, setBindTgSent] = useState(false);
  const [botBindCode, setBotBindCode] = useState("");
  const avatarRef = useRef<HTMLInputElement | null>(null);

  const pushLog = (level: LogEntry["level"], text: string) => {
    setLogs((prev) => [
      { id: Date.now() + Math.random(), ts: new Date().toTimeString().slice(0, 8), level, text },
      ...prev.slice(0, 14),
    ]);
  };

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      pushLog("OK", `COPIED TO CLIPBOARD: ${key}`);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      pushLog("WARN", "CLIPBOARD UNAVAILABLE");
    }
  };

  const runPingAll = async () => {
    setTab("clients");
    pushLog("INFO", "PROBING /health ACROSS ALL AUTHORIZED ROUTES...");
    await clients.probeLatencies();
    pushLog("OK", "LATENCY PROBE COMPLETE — CHECK ASCII SIGNAL BARS BELOW");
  };

  const executeCommand = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setCmdHistory((prev) => [trimmed, ...prev.slice(0, 29)]);
    setHistoryIdx(-1);
    setCmdInput("");
    pushLog("INFO", `$ ${trimmed}`);

    const parts = trimmed.toLowerCase().split(/\s+/);
    const cmd = parts[0];
    const arg = parts[1];

    switch (cmd) {
      case "help":
        pushLog(
          "OK",
          "COMMANDS: status | checkin | clients | ping | history | traffic | invite | account | open <player|subscriptions|cloud|appletv|security|sessions> | clear | logout",
        );
        break;
      case "status":
      case "overview":
        setTab("overview");
        pushLog(
          "OK",
          `USER=${user?.username || "operator"} EXPIRY=${fmtDate(overview.overview?.profile.expiresAt)} PTS=${checkin.calendar?.balance ?? 0} SERVERS=${overview.overview?.serverCount ?? 0}`,
        );
        break;
      case "checkin":
        setTab("overview");
        if (checkin.calendar?.checkedInToday) {
          pushLog("OK", "ALREADY CHECKED IN TODAY");
        } else {
          const cap = await checkin.loadCaptcha();
          if (cap) pushLog("OK", `CAPTCHA LOADED: ${cap.question}`);
        }
        break;
      case "clients":
        setTab("clients");
        pushLog("OK", `LOADED ${clients.embyConfig?.servers.length ?? 0} ROUTES`);
        break;
      case "ping":
        await runPingAll();
        break;
      case "history":
        setTab("archive");
        pushLog("OK", `HISTORY=${watch.history.length} FAVORITES=${watch.favorites.items.length}`);
        break;
      case "traffic":
        setTab("traffic");
        pushLog("OK", `TRAFFIC QUOTA: ${traffic.quota?.enabled ? `${traffic.quota.usagePercent}% USED` : "UNLIMITED"}`);
        break;
      case "invite":
        setTab("invite");
        pushLog("OK", `INVITE QUOTA REMAINING: ${invites.info?.remainingQuota ?? 0}`);
        break;
      case "account":
        setTab("account");
        pushLog("OK", `ACTIVE SESSIONS: ${account.sessions.length}`);
        break;
      case "open":
      case "module": {
        const mod = (arg || "player") as HudModuleId;
        if (VALID_MODULES.includes(mod)) {
          setActiveModule(mod);
          setTab("modules");
          pushLog("OK", `MOUNTED NATIVE MODULE: MOD::${mod.toUpperCase()}`);
        } else {
          pushLog("ERR", `UNKNOWN MODULE "${arg}". USE: ${VALID_MODULES.join("|")}`);
        }
        break;
      }
      case "clear":
        setLogs([]);
        break;
      case "logout":
        pushLog("WARN", "TERMINATING PORTAL SESSION...");
        await logout();
        break;
      default:
        pushLog("ERR", `UNKNOWN COMMAND: "${cmd}". TYPE 'help'`);
        break;
    }
  };

  const handleCmdKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" && cmdHistory.length > 0) {
      e.preventDefault();
      const next = Math.min(cmdHistory.length - 1, historyIdx + 1);
      setHistoryIdx(next);
      setCmdInput(cmdHistory[next] ?? "");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setCmdInput("");
      } else {
        const next = historyIdx - 1;
        setHistoryIdx(next);
        setCmdInput(cmdHistory[next] ?? "");
      }
    }
  };

  const handleLibrarySave = async (
    nextLibs: Array<{ mediaLibraryId: number; hidden: boolean; sortOrder: number | null }>,
  ) => {
    try {
      await client.libraries.save(nextLibs);
      await account.reload();
      pushLog("OK", "MEDIA LIBRARIES SYNCED");
    } catch (err) {
      pushLog("ERR", err instanceof Error ? err.message : "LIBRARY SAVE FAILED");
    }
  };

  const moveLibrary = (idx: number, delta: -1 | 1) => {
    const sorted = [...account.libraries].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
    const target = idx + delta;
    if (target < 0 || target >= sorted.length) return;
    const copy = [...sorted];
    const tmp = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = tmp;
    void handleLibrarySave(
      copy.map((l, i) => ({ mediaLibraryId: l.mediaLibraryId, hidden: l.hidden, sortOrder: i + 1 })),
    );
  };

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await client.me.uploadAvatar(file);
      await account.reload();
      await overview.reload();
      pushLog("OK", "AVATAR UPLOADED");
    } catch (err) {
      pushLog("ERR", err instanceof Error ? err.message : "AVATAR UPLOAD FAILED");
    } finally {
      e.target.value = "";
    }
  };

  const siteName = bootstrap?.branding.systemName || "YIYI::GRID";
  const profile = overview.overview?.profile ?? account.profile;
  const allowImport = clients.importApps && (!clients.importApps.enabled || clients.importApps.mode === "WHITELIST");

  const tabs: Array<{ id: HudTab; code: string; label: string }> = [
    { id: "overview", code: "[01]", label: "OVERVIEW" },
    { id: "clients", code: "[02]", label: "CLIENTS" },
    { id: "archive", code: "[03]", label: "ARCHIVE" },
    { id: "traffic", code: "[04]", label: "TRAFFIC" },
    { id: "invite", code: "[05]", label: "INVITE" },
    { id: "account", code: "[06]", label: "ACCOUNT" },
    { id: "modules", code: "[07]", label: "MODULES" },
  ];

  return (
    <div className="min-h-screen hud-bg text-xs sm:text-[13px] flex flex-col">
      {/* Top Telemetry HUD Bar */}
      <header className="sticky top-0 z-40 bg-void/95 border-b border-matrix/30 backdrop-blur">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-matrix font-bold tracking-wider">
              <span className="w-2 h-2 rounded-full bg-matrix animate-pulse" />
              {siteName}
            </span>
            <span className="px-2 py-0.5 border border-cyanHud/40 text-cyanHud text-[11px]">
              USER:{user?.username || profile?.username}
            </span>
            <span className="hidden md:inline px-2 py-0.5 border border-matrix/30 text-matrix text-[11px]">
              EXP:{fmtDate(profile?.expiresAt)}
            </span>
            <span className="hidden lg:inline px-2 py-0.5 border border-amberHud/40 text-amberHud text-[11px]">
              PTS:{checkin.calendar?.balance ?? renewal.benefits?.balance ?? 0}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="hud-btn-cyan py-1 px-2.5" onClick={() => void runPingAll()}>
              <Activity className="w-3.5 h-3.5" />
              PING
            </button>
            <button type="button" className="hud-btn-cyan py-1 px-2.5 border-alertHud/60 text-alertHud hover:bg-alertHud" onClick={() => void logout()}>
              <LogOut className="w-3.5 h-3.5" />
              LOGOUT
            </button>
          </div>
        </div>

        {/* Tactical Tab Row */}
        <div className="border-t border-cyanHud/20 bg-crt/80">
          <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2 flex items-center gap-1.5 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 border whitespace-nowrap font-bold tracking-wider transition ${
                  tab === t.id
                    ? "border-matrix bg-matrix text-void"
                    : "border-cyanHud/25 text-dimHud hover:border-cyanHud hover:text-cyanHud"
                }`}
              >
                <span className="opacity-75 mr-1">{t.code}</span>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-5 space-y-5">
        {/* Working Interactive Command Bar + Live Buffer */}
        <section className="hud-panel p-3.5 space-y-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executeCommand(cmdInput);
            }}
            className="flex items-center gap-2"
          >
            <Terminal className="w-4 h-4 text-matrix shrink-0" />
            <span className="text-matrix font-bold shrink-0">
              {(user?.username || "op").slice(0, 12)}@yiyi:~$
            </span>
            <input
              type="text"
              className="flex-1 bg-transparent border-0 outline-none text-matrix placeholder:text-dimHud/70 text-xs sm:text-sm"
              placeholder="type command: status | checkin | ping | clients | history | traffic | open player | help"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              onKeyDown={handleCmdKeyDown}
            />
            <button type="submit" className="hud-btn py-1 px-3 text-[11px]">
              RUN
            </button>
          </form>

          {logs.length > 0 && (
            <div className="border-t border-cyanHud/15 pt-2 max-h-24 overflow-y-auto space-y-0.5 text-[11px]">
              {logs.slice(0, 5).map((entry) => (
                <div key={entry.id} className="flex gap-2">
                  <span className="text-dimHud shrink-0">[{entry.ts}]</span>
                  <span
                    className={
                      entry.level === "OK"
                        ? "text-matrix"
                        : entry.level === "ERR"
                          ? "text-alertHud"
                          : entry.level === "WARN"
                            ? "text-amberHud"
                            : "text-cyanHud"
                    }
                  >
                    {entry.text}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── [01] OVERVIEW ──────────────────────────────────────── */}
        {tab === "overview" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="hud-panel p-4 space-y-1">
                <div className="text-[11px] text-dimHud">ACCOUNT_EXPIRY</div>
                <div className="text-lg font-bold text-matrix">{fmtDate(profile?.expiresAt)}</div>
                <div className="text-[11px] text-cyanHud">
                  {profile?.expired ? "STATUS::EXPIRED" : profile?.inGracePeriod ? "STATUS::GRACE" : "STATUS::ACTIVE"}
                </div>
              </div>
              <div className="hud-panel p-4 space-y-1">
                <div className="text-[11px] text-dimHud">POINTS_BALANCE</div>
                <div className="text-lg font-bold text-amberHud">
                  {checkin.calendar?.balance ?? renewal.benefits?.balance ?? 0} PTS
                </div>
                <div className="text-[11px] text-dimHud">
                  CHECKIN::{checkin.calendar?.checkedInToday ? "DONE" : "PENDING"}
                </div>
              </div>
              <div className="hud-panel p-4 space-y-1">
                <div className="text-[11px] text-dimHud">TRAFFIC_TELEMETRY</div>
                <div className="text-lg font-bold text-cyanHud">
                  {overview.overview?.trafficQuota?.enabled
                    ? `${overview.overview.trafficQuota.usagePercent}%`
                    : "UNLIMITED"}
                </div>
                <div className="text-[11px] text-dimHud">
                  {overview.overview?.trafficQuota?.enabled
                    ? `${fmtGiB(overview.overview.trafficQuota.usedBytes)} / ${fmtGiB(overview.overview.trafficQuota.limitBytes)}`
                    : "NO_CAP"}
                </div>
              </div>
              <div className="hud-panel p-4 space-y-1">
                <div className="text-[11px] text-dimHud">AUTHORIZED_ROUTES</div>
                <div className="text-lg font-bold text-matrix">
                  {overview.overview?.serverCount ?? clients.embyConfig?.servers.length ?? 0} NODES
                </div>
                <div className="text-[11px] text-dimHud">
                  APPLE_TV::{overview.overview?.appleTvAvailable ? "ENABLED" : "OFF"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {checkin.calendar?.enabled && (
                <section className="hud-panel p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-matrix/20 pb-2">
                    <span className="text-matrix font-bold">&gt; DAILY_CHECKIN</span>
                    <span className="text-amberHud">+{checkin.calendar.rewardMin}..{checkin.calendar.rewardMax} PTS</span>
                  </div>
                  {checkin.error && <div className="text-alertHud">[ERR] {checkin.error.message}</div>}
                  {checkin.calendar.checkedInToday ? (
                    <div className="text-matrix">
                      [OK] CHECKED IN TODAY (+{checkin.calendar.todayReward ?? 0} PTS // TOTAL {checkin.calendar.balance})
                    </div>
                  ) : !checkin.captcha ? (
                    <button type="button" className="hud-btn" onClick={() => void checkin.loadCaptcha()}>
                      FETCH_CAPTCHA
                    </button>
                  ) : (
                    <form
                      onSubmit={async (e: FormEvent) => {
                        e.preventDefault();
                        const res = await checkin.submit(captchaAns);
                        if (res) {
                          setCaptchaAns("");
                          pushLog("OK", `CHECKIN REWARD +${res.reward} PTS (BAL=${res.balance})`);
                          await overview.reload();
                          await renewal.reload();
                        }
                      }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="px-3 py-1.5 border border-amberHud/50 text-amberHud font-bold">
                        {checkin.captcha.question}
                      </span>
                      <input className="hud-input w-24" placeholder="ANS" value={captchaAns} onChange={(e) => setCaptchaAns(e.target.value)} required />
                      <button type="submit" className="hud-btn" disabled={checkin.submitting}>SUBMIT</button>
                    </form>
                  )}
                </section>
              )}

              <section className="hud-panel p-5 space-y-3">
                <div className="border-b border-matrix/20 pb-2 text-matrix font-bold">
                  &gt; RENEWAL &amp; POINTS_EXCHANGE
                </div>
                {renewal.error && <div className="text-alertHud">[ERR] {renewal.error.message}</div>}
                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    if (!renewCode.trim()) return;
                    const res = await renewal.redeemCode(renewCode.trim());
                    if (res) {
                      setRenewCode("");
                      pushLog("OK", `RENEWED +${res.extendedByDays} DAYS`);
                      await overview.reload();
                    }
                  }}
                  className="flex gap-2"
                >
                  <input className="hud-input flex-1" placeholder="RENEWAL_CODE>" value={renewCode} onChange={(e) => setRenewCode(e.target.value)} />
                  <button type="submit" className="hud-btn shrink-0" disabled={renewal.submitting}>REDEEM</button>
                </form>
                {renewal.benefits?.pointsRenewEnabled && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-cyanHud/20">
                    <span className="text-dimHud">
                      COST: <span className="text-amberHud">{renewal.benefits.pointsRenewCost} PTS</span> →{" "}
                      <span className="text-matrix">+{renewal.benefits.pointsRenewDays} DAYS</span>
                    </span>
                    <button
                      type="button"
                      className="hud-btn-cyan shrink-0"
                      disabled={renewal.submitting || renewal.benefits.balance < (renewal.benefits.pointsRenewCost ?? 0)}
                      onClick={async () => {
                        const res = await renewal.exchangePoints();
                        if (res) {
                          pushLog("OK", `EXCHANGED ${res.pointsCost} PTS FOR +${res.durationDays} DAYS`);
                          await overview.reload();
                          await checkin.reload();
                        }
                      }}
                    >
                      EXCHANGE_PTS
                    </button>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ── [02] CLIENTS & LIBRARIES ───────────────────────────── */}
        {tab === "clients" && (
          <div className="space-y-5">
            <div className="hud-panel p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-matrix/20 pb-2.5">
                <div>
                  <span className="text-matrix font-bold">&gt; EMBY_ROUTES</span>
                  <span className="ml-3 text-cyanHud">USER={clients.embyConfig?.username}</span>
                </div>
                <button type="button" className="hud-btn" onClick={() => void runPingAll()}>
                  <Activity className="w-3.5 h-3.5" />
                  RUN_PING_PROBE
                </button>
              </div>

              {clients.embyConfig?.playbackBlockCode && (
                <div className="border border-amberHud bg-amberHud/10 p-3 text-amberHud">
                  [BLOCKED] {clients.embyConfig.playbackBlockCode}
                </div>
              )}

              <div className="space-y-2.5">
                {(clients.embyConfig?.servers ?? []).map((srv) => {
                  const lat = clients.latencies[srv.url];
                  const sig = lat ? asciiSignalBar(lat.reachable, lat.latencyMs) : null;
                  return (
                    <div key={srv.id ?? srv.url} className="border border-cyanHud/25 bg-void/70 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-matrix font-bold">{srv.name}</span>
                          <span className="text-[11px] text-dimHud">{srv.remark}</span>
                        </div>
                        <span className={`font-bold text-xs ${sig ? sig.color : "text-dimHud"}`}>
                          {sig ? sig.bar : "[-----] UNPROBED"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <code className="text-cyanHud break-all">{srv.url}</code>
                        <button type="button" className="hud-btn-cyan py-1 px-2" onClick={() => void copyText(srv.name, srv.url)}>
                          {copiedKey === srv.name ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          COPY
                        </button>
                      </div>

                      {verifiedImportPw !== null && allowImport && clients.importApps && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-cyanHud/15">
                          {clients.importApps.apps.map((app) => {
                            const href = clients.buildSafeImportUrl(app.importUrlTemplate, {
                              serverUrl: srv.url,
                              serverName: srv.name,
                              username: clients.embyConfig?.username,
                              password: verifiedImportPw,
                            });
                            if (!href) return null;
                            return (
                              <a key={`${srv.url}-${app.id}`} href={href} className="hud-btn py-1 px-2.5 text-[11px]">
                                <ExternalLink className="w-3 h-3" />
                                IMPORT::{app.name}
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Password verification unlock for 1-click import */}
              {allowImport && clients.importApps && clients.importApps.apps.length > 0 && (
                <div className="pt-3 border-t border-matrix/20 space-y-2">
                  <div className="flex items-center gap-2 text-cyanHud font-bold">
                    <KeyRound className="w-3.5 h-3.5" />
                    ONE-CLICK CLIENT IMPORT UNLOCK
                  </div>
                  {verifiedImportPw === null ? (
                    <form
                      onSubmit={async (e: FormEvent) => {
                        e.preventDefault();
                        try {
                          await client.me.verifyPassword(importPw);
                          setVerifiedImportPw(importPw);
                          pushLog("OK", "PASSWORD VERIFIED — SAFE IMPORT LINKS UNLOCKED");
                        } catch (err) {
                          pushLog("ERR", err instanceof Error ? err.message : "PASSWORD VERIFY FAILED");
                        }
                      }}
                      className="flex flex-wrap gap-2"
                    >
                      <input type="password" className="hud-input max-w-xs" placeholder="CURRENT_PASSWORD>" value={importPw} onChange={(e) => setImportPw(e.target.value)} required />
                      <button type="submit" className="hud-btn">UNLOCK_IMPORT</button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2 text-matrix">
                      <ShieldCheck className="w-4 h-4" />
                      [UNLOCKED] SAFE DEEP-LINK IMPORT BUTTONS ACTIVE ABOVE
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Media Libraries */}
            <div className="hud-panel p-5 space-y-3">
              <div className="border-b border-matrix/20 pb-2 text-matrix font-bold">
                &gt; MEDIA_LIBRARY_ORDER &amp; VISIBILITY
              </div>
              <div className="space-y-2">
                {[...account.libraries]
                  .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
                  .map((lib, idx, arr) => (
                    <div key={lib.mediaLibraryId} className="flex items-center justify-between gap-2 border border-cyanHud/20 bg-void/60 px-3 py-2">
                      <span className={lib.hidden ? "text-dimHud line-through" : "text-matrix"}>
                        [{String(idx + 1).padStart(2, "0")}] {lib.mediaLibraryName}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button type="button" className="hud-btn-cyan p-1" disabled={idx === 0} onClick={() => moveLibrary(idx, -1)} aria-label="UP">
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" className="hud-btn-cyan p-1" disabled={idx === arr.length - 1} onClick={() => moveLibrary(idx, 1)} aria-label="DOWN">
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          className="hud-btn-cyan py-1 px-2"
                          onClick={() =>
                            void handleLibrarySave(
                              account.libraries.map((l) => ({
                                mediaLibraryId: l.mediaLibraryId,
                                hidden: l.mediaLibraryId === lib.mediaLibraryId ? !l.hidden : l.hidden,
                                sortOrder: l.sortOrder,
                              })),
                            )
                          }
                        >
                          {lib.hidden ? "HIDDEN" : "VISIBLE"}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* ── [03] ARCHIVE (HISTORY & FAVORITES) ─────────────────── */}
        {tab === "archive" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="hud-panel p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-matrix/20 pb-2">
                <span className="text-matrix font-bold">&gt; WATCH_HISTORY ({watch.history.length})</span>
                {watch.summary && (
                  <span className="text-cyanHud">
                    TOTAL={(watch.summary.totalWatchedMs / 3600_000).toFixed(1)}H
                  </span>
                )}
              </div>
              <div className="divide-y divide-cyanHud/15">
                {watch.history.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-ivory font-bold truncate">{item.mediaTitle}</div>
                      <div className="text-[11px] text-dimHud">
                        {item.mediaSubTitle || item.mediaType} // {new Date(item.watchedAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="text-dimHud hover:text-alertHud p-1"
                      onClick={() => {
                        void watch.deleteHistoryItem(item.id);
                        pushLog("OK", `DELETED HISTORY #${item.id}`);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="hud-panel p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-matrix/20 pb-2">
                <span className="text-matrix font-bold">&gt; FAVORITES ({watch.favorites.items.length})</span>
                {watch.favorites.truncated && (
                  <span className="text-amberHud">CAP={watch.favorites.limit}</span>
                )}
              </div>
              <div className="divide-y divide-cyanHud/15">
                {watch.favorites.items.map((fav) => (
                  <div key={fav.itemId} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-cyanHud font-bold truncate">{fav.title || fav.itemId}</div>
                      <div className="text-[11px] text-dimHud">{fav.mediaType} // {fav.releaseDate || "—"}</div>
                    </div>
                    <button
                      type="button"
                      className="text-dimHud hover:text-alertHud p-1"
                      onClick={() => {
                        void watch.removeFavorite(fav.itemId);
                        pushLog("OK", `REMOVED FAVORITE ${fav.itemId}`);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ── [04] TRAFFIC ───────────────────────────────────────── */}
        {tab === "traffic" && (
          <div className="space-y-4">
            <div className="hud-panel p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-matrix/20 pb-2">
                <span className="text-matrix font-bold">&gt; TRAFFIC_QUOTA</span>
                <div className="flex gap-1.5">
                  {(["DAY", "WEEK", "MONTH"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setTrafficPeriod(p)}
                      className={`px-2.5 py-1 border ${trafficPeriod === p ? "border-matrix bg-matrix text-void font-bold" : "border-cyanHud/30 text-dimHud"}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              {traffic.quota && (
                <div className="space-y-2">
                  <div className="text-matrix font-bold text-sm">
                    {traffic.quota.enabled ? asciiPercentBar(traffic.quota.usagePercent) : "[UNLIMITED]"}
                  </div>
                  <div className="text-cyanHud">
                    USED={fmtGiB(traffic.quota.usedBytes)} // LIMIT={fmtGiB(traffic.quota.limitBytes)} // REM={fmtGiB(traffic.quota.remainingBytes)}
                  </div>
                </div>
              )}
            </div>

            <div className="hud-panel p-5 space-y-2.5">
              <div className="border-b border-matrix/20 pb-2 text-matrix font-bold">
                &gt; ROUTE_BREAKDOWN ({trafficPeriod})
              </div>
              {traffic.routes.map((r) => (
                <div key={`${r.routeType}:${r.routeKey}`} className="flex items-center justify-between py-1.5 border-b border-cyanHud/10">
                  <span className="text-cyanHud">
                    [{r.routeType}] {r.nodeId || r.routeKey}
                  </span>
                  <span className="text-matrix font-bold">{fmtGiB(r.bytesSent)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── [05] INVITATIONS ───────────────────────────────────── */}
        {tab === "invite" && (
          <div className="hud-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-matrix/20 pb-2.5">
              <div>
                <span className="text-matrix font-bold">&gt; INVITATION_DISPATCHER</span>
                <span className="ml-3 text-cyanHud">QUOTA={invites.info?.remainingQuota ?? 0}</span>
              </div>
              {invites.settings?.enabled && (
                <button
                  type="button"
                  className="hud-btn"
                  disabled={invites.creating || (invites.info?.remainingQuota ?? 0) <= 0}
                  onClick={async () => {
                    const created = await invites.createCode();
                    if (created) pushLog("OK", `GENERATED INVITE CODE: ${created.code}`);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  GEN_CODE
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-dimHud">AVAILABLE_CODES:</div>
                {(invites.info?.availableCodes ?? []).map((c) => (
                  <div key={c.id} className="flex items-center justify-between border border-cyanHud/25 bg-void/70 px-3 py-2">
                    <span className="text-matrix font-bold">{c.code}</span>
                    <button
                      type="button"
                      className="hud-btn-cyan py-1 px-2"
                      onClick={() => void copyText(c.code, `${window.location.origin}/#/register?code=${encodeURIComponent(c.code)}`)}
                    >
                      COPY_URL
                    </button>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="text-dimHud">RECENT_INVITES ({invites.info?.successfulInviteCount ?? 0}):</div>
                {(invites.info?.recentInvites ?? []).map((inv) => (
                  <div key={inv.userId} className="flex justify-between border-b border-cyanHud/15 py-1.5">
                    <span className="text-cyanHud">{inv.username}</span>
                    <span className="text-dimHud">{fmtDate(inv.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── [06] ACCOUNT & SECURITY ────────────────────────────── */}
        {tab === "account" && (
          <div className="space-y-4">
            {deepLinks.tgBindToken && (
              <div className="hud-panel p-4 border-matrix space-y-2.5">
                <div className="text-matrix font-bold">&gt; DETECTED TELEGRAM BOT BIND TOKEN</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="hud-btn-cyan"
                    onClick={async () => {
                      const r = await client.bindings.startTelegramFromBotLink(deepLinks.tgBindToken!);
                      pushLog("OK", `OTP SENT TO TG=${r.telegramId}`);
                    }}
                  >
                    SEND_BOT_OTP
                  </button>
                  <input className="hud-input w-36" placeholder="6-DIGIT OTP" value={botBindCode} onChange={(e) => setBotBindCode(e.target.value)} />
                  <button
                    type="button"
                    className="hud-btn"
                    onClick={async () => {
                      const r = await client.bindings.verifyTelegramFromBotLink(deepLinks.tgBindToken!, botBindCode);
                      pushLog("OK", r.message || "TG BOUND");
                      await account.reload();
                    }}
                  >
                    BIND
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="hud-panel p-5 space-y-4">
                <div className="border-b border-matrix/20 pb-2 text-matrix font-bold">&gt; IDENTITY &amp; PASSWORD</div>
                <div className="flex items-center gap-3">
                  {account.profile?.avatarUrl ? (
                    <img src={client.resolveUrl(account.profile.avatarUrl)} alt="" className="w-12 h-12 border border-matrix object-cover" />
                  ) : (
                    <div className="w-12 h-12 border border-matrix flex items-center justify-center text-matrix font-bold">
                      {(account.profile?.username || "OP").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="text-cyanHud font-bold">{account.profile?.username}</div>
                    <div className="flex gap-2">
                      <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={(e) => void handleAvatarChange(e)} />
                      <button type="button" className="hud-btn-cyan py-1 px-2" onClick={() => avatarRef.current?.click()}>
                        <Upload className="w-3 h-3" />
                        UPLOAD_AVATAR
                      </button>
                      {account.profile?.avatarUrl && (
                        <button
                          type="button"
                          className="hud-btn-cyan py-1 px-2 text-alertHud border-alertHud/60"
                          onClick={async () => {
                            await client.me.deleteAvatar();
                            await account.reload();
                            pushLog("OK", "AVATAR CLEARED");
                          }}
                        >
                          DEL
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    try {
                      await client.me.changePassword(newPw, account.profile?.hasPassword ? oldPw : undefined);
                      setOldPw("");
                      setNewPw("");
                      pushLog("OK", "PASSWORD UPDATED");
                    } catch (err) {
                      pushLog("ERR", err instanceof Error ? err.message : "PASSWORD UPDATE FAILED");
                    }
                  }}
                  className="space-y-2.5 pt-3 border-t border-cyanHud/20"
                >
                  {account.profile?.hasPassword && (
                    <input type="password" className="hud-input" placeholder="OLD_PASS>" value={oldPw} onChange={(e) => setOldPw(e.target.value)} required />
                  )}
                  <input type="password" className="hud-input" minLength={6} placeholder="NEW_PASS> min 6 chars" value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                  <button type="submit" className="hud-btn">ROTATE_PASSWORD</button>
                </form>
              </section>

              <section className="hud-panel p-5 space-y-4">
                <div className="border-b border-matrix/20 pb-2 text-matrix font-bold">&gt; TG_2FA &amp; BINDINGS</div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-dimHud">TG_2FA_STATE:</span>
                    <span className="text-matrix font-bold">{account.security?.effectiveTg2fa ? "ACTIVE" : "OFF"}</span>
                  </div>
                  {account.security?.canToggle && (
                    <div className="flex gap-2">
                      <input type="password" className="hud-input flex-1" placeholder="PASS>" value={tg2faPw} onChange={(e) => setTg2faPw(e.target.value)} />
                      {account.security.effectiveTg2fa ? (
                        <button
                          type="button"
                          className="hud-btn-cyan"
                          onClick={async () => {
                            const r = await client.security.requestDisableTg2fa({ password: tg2faPw || undefined });
                            pushLog("OK", r.message);
                            await account.reload();
                          }}
                        >
                          DISABLE
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="hud-btn"
                          onClick={async () => {
                            await client.security.enableTg2fa({ password: tg2faPw });
                            setTg2faPw("");
                            pushLog("OK", "TG_2FA ENABLED");
                            await account.reload();
                          }}
                        >
                          ENABLE
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Email Binding */}
                <div className="pt-3 border-t border-cyanHud/20 space-y-2">
                  <div className="text-dimHud">EMAIL_BIND ({account.profile?.hasEmail ? "LINKED" : "UNBOUND"}):</div>
                  <div className="flex gap-2">
                    <input type="email" className="hud-input flex-1" placeholder="email@domain" value={bindEmail} onChange={(e) => setBindEmail(e.target.value)} />
                    <button type="button" className="hud-btn-cyan" onClick={async () => { await client.bindings.startEmail(bindEmail); setBindEmailSent(true); pushLog("OK", "EMAIL OTP SENT"); }}>SEND</button>
                  </div>
                  {bindEmailSent && (
                    <div className="flex gap-2">
                      <input className="hud-input flex-1" placeholder="OTP>" value={bindEmailCode} onChange={(e) => setBindEmailCode(e.target.value)} />
                      <button type="button" className="hud-btn" onClick={async () => { await client.bindings.verifyEmail(bindEmail, bindEmailCode); setBindEmailSent(false); pushLog("OK", "EMAIL BOUND"); await account.reload(); }}>VERIFY</button>
                    </div>
                  )}
                </div>

                {/* Telegram Binding */}
                <div className="pt-3 border-t border-cyanHud/20 space-y-2">
                  <div className="text-dimHud">TELEGRAM_BIND ({account.profile?.hasTelegram ? "LINKED" : "UNBOUND"}):</div>
                  <div className="flex gap-2">
                    <input inputMode="numeric" className="hud-input flex-1" placeholder="numeric_tg_id" value={bindTgId} onChange={(e) => setBindTgId(e.target.value)} />
                    <button type="button" className="hud-btn-cyan" onClick={async () => { await client.bindings.startTelegram(bindTgId); setBindTgSent(true); pushLog("OK", "TG OTP SENT"); }}>SEND</button>
                  </div>
                  {bindTgSent && (
                    <div className="flex gap-2">
                      <input className="hud-input flex-1" placeholder="6-DIGIT OTP>" value={bindTgCode} onChange={(e) => setBindTgCode(e.target.value)} />
                      <button type="button" className="hud-btn" onClick={async () => { await client.bindings.verifyTelegram(bindTgId, bindTgCode); setBindTgSent(false); pushLog("OK", "TELEGRAM BOUND"); await account.reload(); }}>VERIFY</button>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Active Sessions */}
            <section className="hud-panel p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-matrix/20 pb-2">
                <span className="text-matrix font-bold">&gt; ACTIVE_SESSIONS ({account.sessions.length})</span>
                <button
                  type="button"
                  className="hud-btn-cyan border-alertHud/60 text-alertHud hover:bg-alertHud"
                  onClick={async () => {
                    const r = await client.sessions.revokeOthers();
                    pushLog("WARN", `KILLED ${r.revokedCount} OTHER SESSIONS`);
                    await account.reload();
                  }}
                >
                  KILL_OTHERS
                </button>
              </div>
              {account.sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2 border-b border-cyanHud/15">
                  <div>
                    <span className="text-cyanHud font-bold">{s.deviceName || s.clientName || `SESSION_${s.id}`}</span>
                    {s.current && <span className="ml-2 text-matrix">[CURRENT]</span>}
                    {s.streaming && <span className="ml-2 text-amberHud">[STREAMING]</span>}
                    <div className="text-[11px] text-dimHud">{s.clientName} // IP={s.remoteEndPoint || "—"}</div>
                  </div>
                  {!s.current && (
                    <button
                      type="button"
                      className="hud-btn-cyan py-1 px-2 text-alertHud border-alertHud/60"
                      onClick={async () => {
                        await client.sessions.revoke(s.id);
                        pushLog("WARN", `REVOKED SESSION #${s.id}`);
                        await account.reload();
                      }}
                    >
                      KILL
                    </button>
                  )}
                </div>
              ))}
            </section>
          </div>
        )}

        {/* ── [07] NATIVE MODULES ────────────────────────────────── */}
        {tab === "modules" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {VALID_MODULES.filter((m) => {
                if (m === "player" && bootstrap && !bootstrap.branding.webPlayerEnabled) return false;
                return true;
              }).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setActiveModule(m)}
                  className={`px-3 py-1.5 border font-bold uppercase ${
                    activeModule === m
                      ? "border-matrix bg-matrix text-void"
                      : "border-cyanHud/30 text-cyanHud hover:border-matrix"
                  }`}
                >
                  MOD::{m}
                </button>
              ))}
            </div>
            <HudNativeModulePanel
              module={activeModule}
              bootstrap={bootstrap}
              onSwitchModule={(nextMod) => setActiveModule(nextMod)}
              onGoAccount={() => setTab("account")}
            />
          </div>
        )}
      </main>
    </div>
  );
}
