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
  BarChart3,
  CalendarCheck2,
  Check,
  Clapperboard,
  Clock,
  Cloud,
  Coins,
  Copy,
  Eye,
  EyeOff,
  Film,
  Gift,
  Heart,
  KeyRound,
  LogOut,
  Mail,
  MonitorPlay,
  Play,
  Plus,
  Server,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  Tv,
  Upload,
  UserCog,
  Users,
} from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { NativeModuleView, type NativeModuleId } from "../components/NativeModuleView";
import { QuickConnectModal } from "../components/QuickConnectModal";

type SectionId =
  | "overview"
  | "clients"
  | "archive"
  | "traffic"
  | "invitations"
  | "account"
  | `mod:${NativeModuleId}`;

function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return "无限制";
  const gib = bytes / (1024 * 1024 * 1024);
  if (gib >= 1) return `${gib.toFixed(1)} GiB`;
  return `${(bytes / (1024 * 1024)).toFixed(0)} MiB`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "永久有效";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
}

const NATIVE_MODULE_TABS: Array<{ id: NativeModuleId; label: string; icon: typeof MonitorPlay }> = [
  { id: "player", label: "网页影院", icon: MonitorPlay },
  { id: "subscriptions", label: "追更求片", icon: Film },
  { id: "cloud", label: "网盘 302", icon: Cloud },
  { id: "appletv", label: "Apple TV", icon: Tv },
  { id: "security", label: "安全中心", icon: Shield },
  { id: "sessions", label: "设备管理", icon: Smartphone },
];

export function CinemaPortal({ bootstrap }: { bootstrap: PortalBootstrap | null }) {
  const client = usePortalClient();
  const { user, logout } = useAuthSession();
  const deepLinks = useMemo(() => parseDeepLink(), []);

  const [section, setSection] = useState<SectionId>(() =>
    deepLinks.tgBindToken ? "account" : "overview",
  );
  const [quickConnectOpen, setQuickConnectOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const overview = usePortalOverview();
  const checkin = useCheckin();
  const renewal = useRenewal();
  const clients = useClients();
  const watch = useWatchAndFavorites(24);
  const [trafficPeriod, setTrafficPeriod] = useState<"DAY" | "WEEK" | "MONTH">("MONTH");
  const traffic = useTraffic(trafficPeriod);
  const invites = useInvitations();
  const account = useAccountSecurity();

  // Interactive form states
  const [captchaAns, setCaptchaAns] = useState("");
  const [renewCode, setRenewCode] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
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
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 4000);
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const siteName = bootstrap?.branding.systemName || "NOIR CINEMA";
  const logoUrl = bootstrap?.branding.logoUrl ? client.resolveUrl(bootstrap.branding.logoUrl) : null;
  const profile = overview.overview?.profile ?? account.profile;
  const latestWatch = watch.history[0] ?? null;

  const handleCheckinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await checkin.submit(captchaAns);
    if (res) {
      setCaptchaAns("");
      showToast("ok", `签到成功！获得 +${res.reward} 积分，余额 ${res.balance}`);
      await overview.reload();
      await renewal.reload();
    }
  };

  const handleRenewCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!renewCode.trim()) return;
    const res = await renewal.redeemCode(renewCode.trim());
    if (res) {
      setRenewCode("");
      showToast("ok", `续期成功！已延长 ${res.extendedByDays} 天`);
      await overview.reload();
    }
  };

  const handlePointsExchange = async () => {
    const res = await renewal.exchangePoints();
    if (res) {
      showToast("ok", `积分兑换成功！消耗 ${res.pointsCost} 积分延长 ${res.durationDays} 天`);
      await overview.reload();
      await checkin.reload();
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await client.me.uploadAvatar(file);
      showToast("ok", "头像已更新");
      await account.reload();
      await overview.reload();
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "上传失败");
    } finally {
      e.target.value = "";
    }
  };

  const handleLibrarySave = async (
    nextLibs: Array<{ mediaLibraryId: number; hidden: boolean; sortOrder: number | null }>,
  ) => {
    try {
      await client.libraries.save(nextLibs);
      await account.reload();
      showToast("ok", "媒体库顺序与可见性已保存");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "保存失败");
    }
  };

  const moveLibrary = (index: number, delta: -1 | 1) => {
    const sorted = [...account.libraries].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
    const target = index + delta;
    if (target < 0 || target >= sorted.length) return;
    const copy = [...sorted];
    const tmp = copy[index]!;
    copy[index] = copy[target]!;
    copy[target] = tmp;
    void handleLibrarySave(
      copy.map((item, idx) => ({ mediaLibraryId: item.mediaLibraryId, hidden: item.hidden, sortOrder: idx + 1 })),
    );
  };

  const toggleLibraryHidden = (mediaLibraryId: number) => {
    const updated = account.libraries.map((lib) =>
      lib.mediaLibraryId === mediaLibraryId
        ? { mediaLibraryId: lib.mediaLibraryId, hidden: !lib.hidden, sortOrder: lib.sortOrder }
        : { mediaLibraryId: lib.mediaLibraryId, hidden: lib.hidden, sortOrder: lib.sortOrder },
    );
    void handleLibrarySave(updated);
  };

  const navTabs: Array<{ id: SectionId; label: string }> = [
    { id: "overview", label: "首映厅" },
    { id: "clients", label: "客户端 & 媒体库" },
    { id: "archive", label: "观影档案" },
    { id: "traffic", label: "流量配额" },
    ...(invites.settings?.enabled !== false ? [{ id: "invitations" as SectionId, label: "邀请贵宾" }] : []),
    { id: "account", label: "账户与安全" },
  ];

  return (
    <div className="min-h-screen bg-obsidian text-ivory flex flex-col">
      {/* Top Sticky Translucent Cinema Navbar (NO sidebar!) */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-obsidian/80 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <button
              type="button"
              onClick={() => setSection("overview")}
              className="flex items-center gap-2.5 shrink-0"
            >
              {logoUrl ? (
                <img src={logoUrl} alt={siteName} className="h-8 w-8 rounded-lg object-contain" />
              ) : (
                <span className="w-8 h-8 rounded-lg bg-crimson/20 border border-crimson/50 flex items-center justify-center text-crimson">
                  <Film className="w-4 h-4" />
                </span>
              )}
              <span className="font-display font-bold tracking-wider text-base sm:text-lg">{siteName}</span>
            </button>

            <nav className="hidden lg:flex items-center gap-1">
              {navTabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                    section === item.id
                      ? "bg-gold/15 text-gold border border-gold/40"
                      : "text-ash hover:text-ivory hover:bg-white/5"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setQuickConnectOpen(true)}
              className="cinema-btn-gold text-xs py-1.5 px-3"
            >
              <Server className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">快速连接</span>
            </button>
            <button
              type="button"
              onClick={() => setSection("account")}
              className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 hover:border-gold/40 transition"
            >
              {profile?.avatarUrl ? (
                <img src={client.resolveUrl(profile.avatarUrl)} alt="" className="w-6 h-6 rounded-full object-cover" />
              ) : (
                <span className="w-6 h-6 rounded-full bg-crimson/25 text-gold text-xs font-bold flex items-center justify-center">
                  {(user?.username || "V").slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="text-xs font-medium hidden sm:inline max-w-[96px] truncate">
                {user?.username || profile?.username}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="cinema-btn-ghost p-2"
              title="退出登录"
              aria-label="退出登录"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile / tablet horizontal nav strip + Native Feature Bar */}
        <div className="border-t border-white/5 bg-black/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 overflow-x-auto cinema-strip">
            <div className="flex lg:hidden items-center gap-1.5 pr-3 border-r border-white/10 shrink-0">
              {navTabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${
                    section === item.id ? "bg-gold/20 text-gold" : "text-ash"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="text-[10px] uppercase tracking-[0.2em] text-ash shrink-0">影音模块</span>
            {NATIVE_MODULE_TABS.filter((e) => {
              if (e.id === "player" && bootstrap && !bootstrap.branding.webPlayerEnabled) return false;
              return true;
            }).map((mod) => {
              const Icon = mod.icon;
              const active = section === `mod:${mod.id}`;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setSection(`mod:${mod.id}`)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap transition shrink-0 ${
                    active
                      ? "bg-crimson text-white font-semibold"
                      : "bg-white/5 text-ivory/80 hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {mod.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div
            className={`rounded-xl px-4 py-3 text-sm border ${
              toast.kind === "ok"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-crimson/50 bg-crimson/10 text-red-200"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* ── NATIVE MODULES ─────────────────────────────────────── */}
        {section.startsWith("mod:") && (
          <NativeModuleView
            module={section.replace("mod:", "") as NativeModuleId}
            bootstrap={bootstrap}
            onExit={() => setSection("overview")}
            onNavigateModule={(nextMod) => setSection(`mod:${nextMod}`)}
            onGoAccount={() => setSection("account")}
          />
        )}

        {/* ── OVERVIEW: HERO SPOTLIGHT + BOX OFFICE + POSTER STRIPS ─ */}
        {section === "overview" && (
          <div className="space-y-8">
            {/* Full-width Hero Spotlight */}
            <section className="relative overflow-hidden rounded-3xl cinema-card-gold p-6 sm:p-10">
              {latestWatch?.posterUrl && (
                <img
                  src={client.resolveUrl(latestWatch.posterUrl)}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 top-0 h-full w-1/2 object-cover opacity-20 [mask-image:linear-gradient(to_left,black,transparent)]"
                />
              )}
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-6 items-end">
                <div className="lg:col-span-2 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold/15 border border-gold/30 text-[11px] uppercase tracking-[0.2em] text-gold">
                    <Sparkles className="w-3.5 h-3.5" />
                    {profile?.expired ? "PASS EXPIRED" : profile?.inGracePeriod ? "GRACE PERIOD" : "ACTIVE VIP PASS"}
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
                    {latestWatch ? `继续放映 · ${latestWatch.mediaTitle}` : `欢迎回到 ${siteName}`}
                  </h1>
                  <p className="text-sm text-ash max-w-xl">
                    {latestWatch
                      ? `${latestWatch.mediaSubTitle || latestWatch.mediaType} · 上次观看于 ${new Date(latestWatch.watchedAt).toLocaleString()}`
                      : `尊享 ${overview.overview?.serverCount ?? clients.embyConfig?.servers.length ?? 0} 条高清直连专线，支持多端一键导入与在线播放。`}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {bootstrap?.branding.webPlayerEnabled !== false && (
                      <button
                        type="button"
                        className="cinema-btn-primary"
                        onClick={() => setSection("mod:player")}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        打开网页影院
                      </button>
                    )}
                    <button
                      type="button"
                      className="cinema-btn-gold"
                      onClick={() => setQuickConnectOpen(true)}
                    >
                      <Clapperboard className="w-4 h-4" />
                      一键导入 Emby 客户端
                    </button>
                    <button
                      type="button"
                      className="cinema-btn-ghost"
                      onClick={() => setSection("mod:subscriptions")}
                    >
                      追更与求片
                    </button>
                  </div>
                </div>

                {/* Ticket-stub status summary */}
                <div className="rounded-2xl bg-black/55 border border-gold/25 p-5 space-y-3 backdrop-blur-md">
                  <div className="flex items-center justify-between text-xs border-b border-dashed border-white/15 pb-2.5">
                    <span className="text-ash uppercase tracking-widest">ADMIT ONE</span>
                    <span className="font-mono text-gold">{profile?.username || user?.username}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="text-ash">有效期至</div>
                      <div className="font-semibold text-sm mt-0.5">{formatDate(profile?.expiresAt)}</div>
                    </div>
                    <div>
                      <div className="text-ash">会员积分</div>
                      <div className="font-semibold text-sm text-gold mt-0.5">
                        {checkin.calendar?.balance ?? renewal.benefits?.balance ?? 0} PTS
                      </div>
                    </div>
                    <div>
                      <div className="text-ash">流量使用</div>
                      <div className="font-semibold text-sm mt-0.5">
                        {overview.overview?.trafficQuota?.enabled
                          ? `${overview.overview.trafficQuota.usagePercent}%`
                          : "不限流"}
                      </div>
                    </div>
                    <div>
                      <div className="text-ash">可用线路</div>
                      <div className="font-semibold text-sm mt-0.5">
                        {overview.overview?.serverCount ?? clients.embyConfig?.servers.length ?? 0} 条
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Box Office: Checkin + Renewal */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {checkin.calendar?.enabled && (
                <section className="cinema-card rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold flex items-center gap-2">
                      <CalendarCheck2 className="w-5 h-5 text-gold" />
                      每日票根签到
                    </h2>
                    <span className="text-xs text-gold font-mono">
                      +{checkin.calendar.rewardMin}~{checkin.calendar.rewardMax} PTS
                    </span>
                  </div>
                  {checkin.error && <p className="text-xs text-red-300">{checkin.error.message}</p>}
                  {checkin.calendar.checkedInToday ? (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-sm text-emerald-300 flex items-center justify-between">
                      <span>今日已完成放映厅签到（+{checkin.calendar.todayReward ?? 0} 积分）</span>
                      <span className="font-mono font-bold">{checkin.calendar.balance} PTS</span>
                    </div>
                  ) : !checkin.captcha ? (
                    <button type="button" className="cinema-btn-gold" onClick={() => void checkin.loadCaptcha()}>
                      <Coins className="w-4 h-4" />
                      领取今日算术签章
                    </button>
                  ) : (
                    <form onSubmit={handleCheckinSubmit} className="flex flex-wrap items-center gap-2.5">
                      <span className="px-3.5 py-2 rounded-lg bg-black/60 border border-gold/30 font-mono text-sm text-gold">
                        {checkin.captcha.question}
                      </span>
                      <input
                        className="cinema-input w-28"
                        placeholder="答案"
                        value={captchaAns}
                        onChange={(e) => setCaptchaAns(e.target.value)}
                        required
                      />
                      <button type="submit" className="cinema-btn-primary" disabled={checkin.submitting}>
                        确认签到
                      </button>
                    </form>
                  )}
                </section>
              )}

              <section className="cinema-card rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-xl font-bold flex items-center gap-2">
                  <Gift className="w-5 h-5 text-crimson" />
                  礼券续期 & 积分兑换
                </h2>
                {renewal.error && <p className="text-xs text-red-300">{renewal.error.message}</p>}
                <form onSubmit={handleRenewCode} className="flex gap-2">
                  <input
                    className="cinema-input flex-1"
                    placeholder="输入 VIP 续期码"
                    value={renewCode}
                    onChange={(e) => setRenewCode(e.target.value)}
                  />
                  <button type="submit" className="cinema-btn-primary shrink-0" disabled={renewal.submitting}>
                    兑换
                  </button>
                </form>
                {renewal.benefits?.pointsRenewEnabled && (
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
                    <span className="text-xs text-ash">
                      使用 <strong className="text-gold">{renewal.benefits.pointsRenewCost}</strong> 积分延长{" "}
                      <strong className="text-ivory">{renewal.benefits.pointsRenewDays}</strong> 天（余额{" "}
                      {renewal.benefits.balance}）
                    </span>
                    <button
                      type="button"
                      className="cinema-btn-ghost shrink-0"
                      disabled={renewal.submitting || renewal.benefits.balance < (renewal.benefits.pointsRenewCost ?? 0)}
                      onClick={() => void handlePointsExchange()}
                    >
                      积分续期
                    </button>
                  </div>
                )}
              </section>
            </div>

            {/* Horizontal Scrollable Poster Strip: Watch History */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold flex items-center gap-2">
                  <Clock className="w-5 h-5 text-gold" />
                  近期放映记录
                </h2>
                <button type="button" className="text-xs text-gold hover:underline" onClick={() => setSection("archive")}>
                  查看全部档案 →
                </button>
              </div>
              <div className="flex gap-4 overflow-x-auto pb-3 cinema-strip">
                {watch.history.map((item) => {
                  const pct =
                    item.durationSeconds && item.progressSeconds
                      ? Math.min(100, Math.round((item.progressSeconds / item.durationSeconds) * 100))
                      : item.isCompleted
                        ? 100
                        : 0;
                  return (
                    <div key={item.id} className="w-44 shrink-0 cinema-card rounded-xl overflow-hidden group">
                      <div className="aspect-[2/3] bg-velvet relative overflow-hidden">
                        {item.posterUrl ? (
                          <img
                            src={client.resolveUrl(item.posterUrl)}
                            alt={item.mediaTitle}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center p-4 text-center font-display text-sm text-gold/80">
                            {item.mediaTitle}
                          </div>
                        )}
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-black/70">
                          <div className="h-full bg-crimson" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <div className="p-3 space-y-0.5">
                        <div className="text-xs font-semibold truncate">{item.mediaTitle}</div>
                        <div className="text-[11px] text-ash truncate">{item.mediaSubTitle || item.mediaType}</div>
                      </div>
                    </div>
                  );
                })}
                {watch.history.length === 0 && (
                  <p className="text-sm text-ash">暂无近期放映记录。</p>
                )}
              </div>
            </section>

            {/* Horizontal Scrollable Poster Strip: Favorites */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold flex items-center gap-2">
                  <Heart className="w-5 h-5 text-crimson" />
                  私人典藏片单
                </h2>
                {watch.favorites.truncated && (
                  <span className="text-xs text-gold">已截断至前 {watch.favorites.limit} 条</span>
                )}
              </div>
              <div className="flex gap-4 overflow-x-auto pb-3 cinema-strip">
                {watch.favorites.items.map((fav) => (
                  <div key={fav.itemId} className="w-40 shrink-0 cinema-card rounded-xl overflow-hidden">
                    <div className="aspect-[2/3] bg-velvet overflow-hidden">
                      {fav.posterUrl ? (
                        <img src={client.resolveUrl(fav.posterUrl)} alt={fav.title || ""} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-3 text-center font-display text-xs text-ivory/80">
                          {fav.title || fav.itemId}
                        </div>
                      )}
                    </div>
                    <div className="p-2.5">
                      <div className="text-xs font-semibold truncate">{fav.title || fav.itemId}</div>
                      <div className="text-[11px] text-ash">{fav.releaseDate || fav.mediaType}</div>
                    </div>
                  </div>
                ))}
                {watch.favorites.items.length === 0 && (
                  <p className="text-sm text-ash">暂无典藏影片。</p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ── CLIENTS & MEDIA LIBRARIES ──────────────────────────── */}
        {section === "clients" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold">Emby 播放线路与媒体库</h2>
                <p className="text-xs text-ash">
                  客户端登录用户名：<span className="font-mono text-gold">{clients.embyConfig?.username}</span>
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="cinema-btn-ghost" onClick={() => void clients.probeLatencies()}>
                  <Activity className="w-4 h-4 text-gold" />
                  全线路测速
                </button>
                <button type="button" className="cinema-btn-gold" onClick={() => setQuickConnectOpen(true)}>
                  <KeyRound className="w-4 h-4" />
                  一键安全导入
                </button>
              </div>
            </div>

            {clients.embyConfig?.playbackBlockCode && (
              <div className="rounded-xl border border-gold/50 bg-gold/10 p-3.5 text-sm text-gold">
                播放受限：{clients.embyConfig.playbackBlockCode}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(clients.embyConfig?.servers ?? []).map((srv) => {
                const lat = clients.latencies[srv.url];
                return (
                  <div key={srv.id ?? srv.url} className="cinema-card rounded-2xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">{srv.name}</div>
                        {srv.remark && <p className="text-xs text-ash mt-0.5">{srv.remark}</p>}
                      </div>
                      {lat && (
                        <span
                          className={`text-[11px] font-mono px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                            lat.reachable ? "bg-emerald-500/20 text-emerald-300" : "bg-crimson/20 text-red-300"
                          }`}
                        >
                          {lat.reachable ? `${lat.latencyMs}ms` : "不可达"}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-xs font-mono">
                      <span className="truncate flex-1 text-gold/90">{srv.url}</span>
                      <button type="button" onClick={() => void copyText(srv.url, srv.url)} aria-label="复制地址">
                        {copiedId === srv.url ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-ash" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Media Library Visibility & Sort Order */}
            <section className="cinema-card rounded-2xl p-6 space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold">个人媒体库显示与排序</h3>
                <p className="text-xs text-ash">隐藏不需要的分类或调整客户端媒体库排列顺序，实时同步至 Emby。</p>
              </div>
              <div className="space-y-2">
                {[...account.libraries]
                  .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
                  .map((lib, idx, arr) => (
                    <div
                      key={lib.mediaLibraryId}
                      className="flex items-center justify-between gap-3 rounded-xl bg-black/40 border border-white/10 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono text-gold w-6">#{idx + 1}</span>
                        <span className={`text-sm font-medium ${lib.hidden ? "text-ash line-through" : "text-ivory"}`}>
                          {lib.mediaLibraryName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          className="cinema-btn-ghost p-1.5"
                          disabled={idx === 0}
                          onClick={() => moveLibrary(idx, -1)}
                          aria-label="上移"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          className="cinema-btn-ghost p-1.5"
                          disabled={idx === arr.length - 1}
                          onClick={() => moveLibrary(idx, 1)}
                          aria-label="下移"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          className="cinema-btn-ghost text-xs py-1 px-2.5"
                          onClick={() => toggleLibraryHidden(lib.mediaLibraryId)}
                        >
                          {lib.hidden ? <EyeOff className="w-3.5 h-3.5 text-ash" /> : <Eye className="w-3.5 h-3.5 text-gold" />}
                          {lib.hidden ? "已隐藏" : "显示中"}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          </div>
        )}

        {/* ── WATCH HISTORY & FAVORITES ARCHIVE ──────────────────── */}
        {section === "archive" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold">观影历史与私人典藏</h2>
              {watch.summary && (
                <div className="px-4 py-1.5 rounded-full bg-gold/10 border border-gold/30 text-xs text-gold font-mono">
                  累计观影 {(watch.summary.totalWatchedMs / 3600_000).toFixed(1)} 小时
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="cinema-card rounded-2xl p-6 space-y-3">
                <h3 className="font-semibold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gold" />
                  观看记录 ({watch.history.length})
                </h3>
                <div className="divide-y divide-white/10">
                  {watch.history.map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{item.mediaTitle}</div>
                        <div className="text-xs text-ash">
                          {item.mediaSubTitle || item.mediaType} · {new Date(item.watchedAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="text-ash hover:text-crimson p-1.5"
                        onClick={() => void watch.deleteHistoryItem(item.id)}
                        aria-label="删除记录"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="cinema-card rounded-2xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Heart className="w-4 h-4 text-crimson" />
                    收藏片单 ({watch.favorites.items.length})
                  </h3>
                  {watch.favorites.truncated && (
                    <span className="text-xs text-gold">前 {watch.favorites.limit} 条</span>
                  )}
                </div>
                <div className="divide-y divide-white/10">
                  {watch.favorites.items.map((fav) => (
                    <div key={fav.itemId} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{fav.title || fav.itemId}</div>
                        <div className="text-xs text-ash">{fav.mediaType} {fav.releaseDate ? `· ${fav.releaseDate}` : ""}</div>
                      </div>
                      <button
                        type="button"
                        className="text-ash hover:text-crimson p-1.5"
                        onClick={() => void watch.removeFavorite(fav.itemId)}
                        aria-label="移出收藏"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ── TRAFFIC ────────────────────────────────────────────── */}
        {section === "traffic" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                <BarChart3 className="w-6 h-6 text-gold" />
                流量配额与分线路消耗
              </h2>
              <div className="flex gap-1 bg-white/5 p-1 rounded-xl text-xs">
                {(["DAY", "WEEK", "MONTH"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTrafficPeriod(p)}
                    className={`px-3 py-1 rounded-lg ${trafficPeriod === p ? "bg-crimson text-white font-semibold" : "text-ash"}`}
                  >
                    {p === "DAY" ? "今日" : p === "WEEK" ? "本周" : "本月"}
                  </button>
                ))}
              </div>
            </div>

            {traffic.quota && (
              <div className="cinema-card-gold rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-ash">周期总配额（{traffic.quota.periodType || "无限制"}）</span>
                  <span className="font-mono font-semibold text-gold">
                    {formatBytes(traffic.quota.usedBytes)} / {formatBytes(traffic.quota.limitBytes)}
                  </span>
                </div>
                {traffic.quota.enabled && (
                  <div className="h-3 rounded-full bg-black/60 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${traffic.quota.exhausted ? "bg-crimson" : "bg-gradient-to-r from-gold to-crimson"}`}
                      style={{ width: `${Math.min(100, traffic.quota.usagePercent)}%` }}
                    />
                  </div>
                )}
                <div className="flex justify-between text-xs text-ash">
                  <span>剩余：{traffic.quota.enabled ? formatBytes(traffic.quota.remainingBytes) : "不限流"}</span>
                  {traffic.quota.resetAt && <span>重置：{new Date(traffic.quota.resetAt).toLocaleString()}</span>}
                </div>
              </div>
            )}

            <div className="cinema-card rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-gold">线路流量明细</h3>
              <div className="divide-y divide-white/10">
                {traffic.routes.map((r) => (
                  <div key={`${r.routeType}:${r.routeKey}`} className="py-3 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium">{r.nodeId || r.routeKey}</span>
                      <span className="ml-2 text-[11px] font-mono text-ash">{r.routeType}</span>
                    </div>
                    <span className="font-mono text-gold">{formatBytes(r.bytesSent)}</span>
                  </div>
                ))}
                {traffic.routes.length === 0 && <p className="text-xs text-ash py-3">当前周期暂无流量消耗。</p>}
              </div>
            </div>
          </div>
        )}

        {/* ── INVITATIONS ────────────────────────────────────────── */}
        {section === "invitations" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                  <Users className="w-6 h-6 text-gold" />
                  贵宾邀请函
                </h2>
                <p className="text-xs text-ash">
                  {invites.settings?.enabled
                    ? `受邀成员获赠 ${invites.settings.accountDurationDays} 天会员，邀请码有效期 ${invites.settings.codeExpiresInDays} 天`
                    : "站点当前未开放邀请功能"}
                </p>
              </div>
              {invites.settings?.enabled && (
                <button
                  type="button"
                  className="cinema-btn-gold"
                  disabled={invites.creating || (invites.info?.remainingQuota ?? 0) <= 0}
                  onClick={() => void invites.createCode()}
                >
                  <Plus className="w-4 h-4" />
                  签发邀请码（余 {invites.info?.remainingQuota ?? 0}）
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="cinema-card rounded-2xl p-6 space-y-3">
                <h3 className="text-sm font-semibold text-gold">未使用邀请码</h3>
                {(invites.info?.availableCodes ?? []).map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl bg-black/50 border border-white/10 px-4 py-3">
                    <div>
                      <div className="font-mono font-bold text-sm">{c.code}</div>
                      {c.expiresAt && <div className="text-[11px] text-ash">有效期至 {formatDate(c.expiresAt)}</div>}
                    </div>
                    <button
                      type="button"
                      className="cinema-btn-ghost text-xs py-1 px-2.5"
                      onClick={() => void copyText(c.code, `${window.location.origin}/#/register?code=${encodeURIComponent(c.code)}`)}
                    >
                      {copiedId === c.code ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      复制邀请链
                    </button>
                  </div>
                ))}
                {(invites.info?.availableCodes.length ?? 0) === 0 && <p className="text-xs text-ash">暂无可用邀请码。</p>}
              </div>

              <div className="cinema-card rounded-2xl p-6 space-y-3">
                <h3 className="text-sm font-semibold text-gold">
                  已入场成员 ({invites.info?.successfulInviteCount ?? 0})
                </h3>
                <div className="divide-y divide-white/10">
                  {(invites.info?.recentInvites ?? []).map((inv) => (
                    <div key={inv.userId} className="py-2.5 flex justify-between text-sm">
                      <span>{inv.username}</span>
                      <span className="text-xs text-ash">{formatDate(inv.createdAt)}</span>
                    </div>
                  ))}
                  {(invites.info?.recentInvites.length ?? 0) === 0 && <p className="text-xs text-ash">暂无受邀成员。</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── ACCOUNT & SECURITY ─────────────────────────────────── */}
        {section === "account" && (
          <div className="space-y-6">
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <UserCog className="w-6 h-6 text-gold" />
              账户资料与安全设置
            </h2>

            {deepLinks.tgBindToken && (
              <div className="cinema-card-gold rounded-2xl p-5 space-y-3">
                <div className="text-sm font-semibold text-gold">检测到 Telegram Bot 绑定链接</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="cinema-btn-ghost"
                    onClick={async () => {
                      try {
                        const r = await client.bindings.startTelegramFromBotLink(deepLinks.tgBindToken!);
                        showToast("ok", `验证码已发送至 Telegram (${r.telegramId})`);
                      } catch (err) {
                        showToast("err", err instanceof Error ? err.message : "发送失败");
                      }
                    }}
                  >
                    发送 6 位验证码
                  </button>
                  <input className="cinema-input max-w-[160px]" placeholder="6 位验证码" value={botBindCode} onChange={(e) => setBotBindCode(e.target.value)} />
                  <button
                    type="button"
                    className="cinema-btn-gold"
                    onClick={async () => {
                      try {
                        const r = await client.bindings.verifyTelegramFromBotLink(deepLinks.tgBindToken!, botBindCode);
                        showToast("ok", r.message || "Telegram 绑定完成");
                        await account.reload();
                      } catch (err) {
                        showToast("err", err instanceof Error ? err.message : "验证失败");
                      }
                    }}
                  >
                    确认绑定
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Avatar + Password */}
              <section className="cinema-card rounded-2xl p-6 space-y-5">
                <div className="flex items-center gap-4">
                  {account.profile?.avatarUrl ? (
                    <img src={client.resolveUrl(account.profile.avatarUrl)} alt="" className="w-16 h-16 rounded-full object-cover border border-gold/40" />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-crimson/20 border border-gold/30 flex items-center justify-center font-display text-2xl text-gold">
                      {(account.profile?.username || "V").slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="font-semibold">{account.profile?.username}</div>
                    <div className="flex gap-2">
                      <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => void handleAvatarUpload(e)} />
                      <button type="button" className="cinema-btn-ghost text-xs py-1 px-2.5" onClick={() => avatarInputRef.current?.click()}>
                        <Upload className="w-3.5 h-3.5" />
                        上传头像 (≤2MB)
                      </button>
                      {account.profile?.avatarUrl && (
                        <button
                          type="button"
                          className="cinema-btn-ghost text-xs py-1 px-2.5 text-red-300"
                          onClick={async () => {
                            await client.me.deleteAvatar();
                            await account.reload();
                            showToast("ok", "头像已移除");
                          }}
                        >
                          清除
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await client.me.changePassword(newPw, account.profile?.hasPassword ? oldPw : undefined);
                      setOldPw("");
                      setNewPw("");
                      showToast("ok", "密码已更新");
                    } catch (err) {
                      showToast("err", err instanceof Error ? err.message : "密码修改失败");
                    }
                  }}
                  className="space-y-3 pt-4 border-t border-white/10"
                >
                  <div className="text-xs uppercase tracking-widest text-gold">修改登录密码</div>
                  {account.profile?.hasPassword && (
                    <input type="password" className="cinema-input" placeholder="当前密码" value={oldPw} onChange={(e) => setOldPw(e.target.value)} required />
                  )}
                  <input type="password" className="cinema-input" placeholder="新密码（至少 6 位）" minLength={6} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                  <button type="submit" className="cinema-btn-primary text-xs">保存新密码</button>
                </form>
              </section>

              {/* TG 2FA + Email/TG Bindings */}
              <section className="cinema-card rounded-2xl p-6 space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold flex items-center gap-2">
                      <Shield className="w-4 h-4 text-gold" />
                      Telegram 两步登录保护
                    </span>
                    <span className="text-xs font-mono text-gold">
                      {account.security?.effectiveTg2fa ? "ENABLED" : "OFF"}
                    </span>
                  </div>
                  {account.security?.canToggle && (
                    <div className="flex flex-wrap gap-2">
                      <input type="password" className="cinema-input flex-1 min-w-[140px]" placeholder="输入密码以变更 2FA" value={tg2faPw} onChange={(e) => setTg2faPw(e.target.value)} />
                      {account.security.effectiveTg2fa ? (
                        <button
                          type="button"
                          className="cinema-btn-ghost"
                          onClick={async () => {
                            try {
                              const r = await client.security.requestDisableTg2fa({ password: tg2faPw || undefined });
                              showToast("ok", r.message);
                              await account.reload();
                            } catch (err) {
                              showToast("err", err instanceof Error ? err.message : "操作失败");
                            }
                          }}
                        >
                          申请关闭
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="cinema-btn-gold"
                          onClick={async () => {
                            try {
                              await client.security.enableTg2fa({ password: tg2faPw });
                              setTg2faPw("");
                              showToast("ok", "已开启 Telegram 两步保护");
                              await account.reload();
                            } catch (err) {
                              showToast("err", err instanceof Error ? err.message : "开启失败");
                            }
                          }}
                        >
                          开启 2FA
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Email Bind */}
                <div className="pt-4 border-t border-white/10 space-y-2.5">
                  <div className="text-xs font-semibold flex items-center gap-1.5 text-ash">
                    <Mail className="w-3.5 h-3.5 text-gold" />
                    邮箱绑定（{account.profile?.hasEmail ? "已绑定" : "未绑定"}）
                  </div>
                  <div className="flex gap-2">
                    <input type="email" className="cinema-input flex-1" placeholder="输入邮箱地址" value={bindEmail} onChange={(e) => setBindEmail(e.target.value)} />
                    <button
                      type="button"
                      className="cinema-btn-ghost shrink-0"
                      onClick={async () => {
                        try {
                          await client.bindings.startEmail(bindEmail);
                          setBindEmailSent(true);
                          showToast("ok", "邮箱验证码已发送");
                        } catch (err) {
                          showToast("err", err instanceof Error ? err.message : "发送失败");
                        }
                      }}
                    >
                      发码
                    </button>
                  </div>
                  {bindEmailSent && (
                    <div className="flex gap-2">
                      <input className="cinema-input flex-1" placeholder="输入邮箱验证码" value={bindEmailCode} onChange={(e) => setBindEmailCode(e.target.value)} />
                      <button
                        type="button"
                        className="cinema-btn-gold shrink-0"
                        onClick={async () => {
                          try {
                            await client.bindings.verifyEmail(bindEmail, bindEmailCode);
                            setBindEmailSent(false);
                            showToast("ok", "邮箱绑定成功");
                            await account.reload();
                          } catch (err) {
                            showToast("err", err instanceof Error ? err.message : "绑定失败");
                          }
                        }}
                      >
                        验证绑定
                      </button>
                    </div>
                  )}
                </div>

                {/* Telegram Bind */}
                <div className="pt-4 border-t border-white/10 space-y-2.5">
                  <div className="text-xs font-semibold flex items-center gap-1.5 text-ash">
                    <Smartphone className="w-3.5 h-3.5 text-gold" />
                    Telegram 绑定（{account.profile?.hasTelegram ? "已绑定" : "未绑定"}）
                  </div>
                  <div className="flex gap-2">
                    <input inputMode="numeric" className="cinema-input flex-1" placeholder="Telegram 数字 ID" value={bindTgId} onChange={(e) => setBindTgId(e.target.value)} />
                    <button
                      type="button"
                      className="cinema-btn-ghost shrink-0"
                      onClick={async () => {
                        try {
                          await client.bindings.startTelegram(bindTgId);
                          setBindTgSent(true);
                          showToast("ok", "Bot 验证码已发送");
                        } catch (err) {
                          showToast("err", err instanceof Error ? err.message : "发送失败");
                        }
                      }}
                    >
                      发码
                    </button>
                  </div>
                  {bindTgSent && (
                    <div className="flex gap-2">
                      <input className="cinema-input flex-1" placeholder="输入 6 位 Bot 验证码" value={bindTgCode} onChange={(e) => setBindTgCode(e.target.value)} />
                      <button
                        type="button"
                        className="cinema-btn-gold shrink-0"
                        onClick={async () => {
                          try {
                            await client.bindings.verifyTelegram(bindTgId, bindTgCode);
                            setBindTgSent(false);
                            showToast("ok", "Telegram 绑定成功");
                            await account.reload();
                          } catch (err) {
                            showToast("err", err instanceof Error ? err.message : "绑定失败");
                          }
                        }}
                      >
                        确认绑定
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Active Sessions */}
            <section className="cinema-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-gold" />
                  已登录终端会话 ({account.sessions.length})
                </h3>
                <button
                  type="button"
                  className="cinema-btn-ghost text-xs text-red-300"
                  onClick={async () => {
                    const r = await client.sessions.revokeOthers();
                    showToast("ok", `已下线其他 ${r.revokedCount} 台设备`);
                    await account.reload();
                  }}
                >
                  踢出其他全部设备
                </button>
              </div>
              <div className="divide-y divide-white/10">
                {account.sessions.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium">
                        {s.deviceName || s.clientName || `会话 #${s.id}`}
                        {s.current && (
                          <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-gold/20 text-gold">当前设备</span>
                        )}
                        {s.streaming && (
                          <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-crimson/25 text-red-200">播放中</span>
                        )}
                      </div>
                      <div className="text-xs text-ash font-mono">
                        {s.clientName} · {s.remoteEndPoint || "—"}
                      </div>
                    </div>
                    {!s.current && (
                      <button
                        type="button"
                        className="cinema-btn-ghost text-xs py-1 px-2.5 text-red-300"
                        onClick={async () => {
                          await client.sessions.revoke(s.id);
                          await account.reload();
                          showToast("ok", "已撤销该终端会话");
                        }}
                      >
                        踢出
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      <QuickConnectModal
        open={quickConnectOpen}
        onClose={() => setQuickConnectOpen(false)}
        embyConfig={clients.embyConfig}
        importApps={clients.importApps}
        latencies={clients.latencies}
        onProbe={clients.probeLatencies}
      />
    </div>
  );
}
