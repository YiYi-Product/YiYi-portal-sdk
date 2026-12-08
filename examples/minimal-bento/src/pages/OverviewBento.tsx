import type { PortalBootstrap, ServerLatencyResult } from "@yiyi/portal-sdk";
import type { BentoModuleId } from "../components/NativeModulePanel";
import {
  Activity,
  ArrowUpRight,
  CalendarCheck2,
  Check,
  Cloud,
  Coins,
  Film,
  Gift,
  Loader2,
  Play,
  Shield,
  Sparkles,
  Tv,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { RingGauge } from "../components/RingGauge";
import type { BentoSection } from "../components/CommandPalette";
import { useCheckin, usePortalClient, usePortalOverview, useRenewal } from "../hooks";

function formatGiB(bytes: number | null | undefined): string {
  if (bytes == null) return "无限制";
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GiB`;
}

function calcDaysLeft(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const diff = Date.parse(iso) - Date.now();
  return Math.max(0, Math.ceil(diff / 86400_000));
}

export interface OverviewBentoProps {
  bootstrap: PortalBootstrap | null;
  latencies: Record<string, ServerLatencyResult>;
  probing: boolean;
  onRunPing: () => void;
  onNavigate: (section: BentoSection) => void;
}

export function OverviewBento({
  bootstrap,
  latencies,
  probing,
  onRunPing,
  onNavigate,
}: OverviewBentoProps) {
  const client = usePortalClient();
  const { overview, loading, reload } = usePortalOverview();
  const checkin = useCheckin();
  const renewal = useRenewal();

  const [captchaPopoverOpen, setCaptchaPopoverOpen] = useState(false);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [renewCode, setRenewCode] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const openCheckinPopover = async () => {
    setCaptchaPopoverOpen(true);
    if (!checkin.captcha) {
      await checkin.loadCaptcha();
    }
  };

  const handleCheckinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await checkin.submit(captchaAnswer);
    if (res) {
      setCaptchaAnswer("");
      setCaptchaPopoverOpen(false);
      setToastMsg(`签到成功，获得 +${res.reward} 积分（当前余额 ${res.balance}）`);
      await reload();
    }
  };

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!renewCode.trim()) return;
    const res = await renewal.redeemCode(renewCode.trim());
    if (res) {
      setRenewCode("");
      setToastMsg(`续期码兑换成功，有效期已延长 ${res.extendedByDays} 天`);
      await reload();
    }
  };

  const handleExchangePoints = async () => {
    const res = await renewal.exchangePoints();
    if (res) {
      setToastMsg(`积分兑换成功，消耗 ${res.pointsCost} 积分延长 ${res.durationDays} 天`);
      await reload();
    }
  };

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center py-24 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        正在同步 Bento 概览…
      </div>
    );
  }

  const profile = overview?.profile;
  const quota = overview?.trafficQuota;
  const daysLeft = calcDaysLeft(profile?.expiresAt);
  const expiryRingPct = daysLeft === null ? 100 : Math.min(100, Math.round((daysLeft / 30) * 100));
  const avatarSrc = profile?.avatarUrl ? client.resolveUrl(profile.avatarUrl) : null;
  const balance = checkin.calendar?.balance ?? renewal.benefits?.balance ?? 0;
  const fastestLatency = Object.values(latencies)
    .filter((l) => l.reachable && l.latencyMs != null)
    .sort((a, b) => (a.latencyMs ?? 9999) - (b.latencyMs ?? 9999))[0];

  const modules: Array<{ id: BentoModuleId; label: string; desc: string; icon: React.ReactNode }> = [
    { id: "player", label: "网页播放器", desc: "在线即点即播", icon: <Play className="w-4 h-4" /> },
    { id: "subscriptions", label: "追更与求片", desc: "TMDB 自动入库", icon: <Film className="w-4 h-4" /> },
    { id: "cloud", label: "个人网盘 302", desc: "直链账号绑定", icon: <Cloud className="w-4 h-4" /> },
    { id: "appletv", label: "Apple TV", desc: "线路代理配对", icon: <Tv className="w-4 h-4" /> },
    { id: "security", label: "安全中心", desc: "TG 两步保护", icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="bento-card px-4 py-3 border-ok/35 bg-ok/10 text-ok text-xs font-medium flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            {toastMsg}
          </span>
          <button type="button" onClick={() => setToastMsg(null)} aria-label="关闭提示">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Asymmetric Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Cell 1 (7 cols): Identity & Expiry SVG Ring */}
        <section className="bento-card md:col-span-7 p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {avatarSrc ? (
                <img src={avatarSrc} alt={profile?.username || "Avatar"} className="w-12 h-12 rounded-2xl object-cover border border-hairline" />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent flex items-center justify-center font-bold text-lg shrink-0">
                  {(profile?.username || "U").slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">MEMBER PROFILE</div>
                <h2 className="text-xl font-semibold tracking-tight truncate">{profile?.username || "用户"}</h2>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                      profile?.expired
                        ? "bg-err/15 text-err"
                        : profile?.inGracePeriod
                          ? "bg-warn/15 text-warn"
                          : "bg-ok/15 text-ok"
                    }`}
                  >
                    {profile?.expired ? "已过期" : profile?.inGracePeriod ? "宽限期" : "有效订阅"}
                  </span>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {profile?.expiresAt ? `到期 ${new Date(profile.expiresAt).toLocaleDateString()}` : "永久有效"}
                  </span>
                </div>
              </div>
            </div>

            <RingGauge
              percent={expiryRingPct}
              label={daysLeft === null ? "∞" : `${daysLeft}d`}
              sublabel="剩余"
              colorClass={daysLeft !== null && daysLeft <= 7 ? "text-warn" : "text-accent"}
            />
          </div>

          {/* Inline Check-in Pill with Popover Captcha */}
          {checkin.calendar?.enabled && (
            <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-subtle px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs">
                <Coins className="w-4 h-4 text-warn shrink-0" />
                <span className="text-ink-muted">积分余额</span>
                <strong className="text-sm font-bold text-ink tabular-nums">{balance}</strong>
                <span className="text-ink-faint">· 本月已签 {checkin.calendar.days.length} 天</span>
              </div>

              {checkin.calendar.checkedInToday ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 text-ok px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0">
                  <CalendarCheck2 className="w-3.5 h-3.5" />
                  今日已签 +{checkin.calendar.todayReward ?? 0}
                </span>
              ) : (
                <button
                  type="button"
                  className="bento-btn-primary py-1.5 px-3 text-xs rounded-full"
                  onClick={() => void openCheckinPopover()}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  今日签到 ({checkin.calendar.rewardMin}~{checkin.calendar.rewardMax} 积分)
                </button>
              )}

              {captchaPopoverOpen && !checkin.calendar.checkedInToday && (
                <div className="w-full mt-2 pt-3 border-t border-hairline">
                  {checkin.error && <p className="text-xs text-err mb-2">{checkin.error.message}</p>}
                  {!checkin.captcha ? (
                    <div className="flex items-center gap-2 text-xs text-ink-muted">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      加载算术验证码…
                    </div>
                  ) : (
                    <form onSubmit={handleCheckinSubmit} className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1.5 rounded-xl bg-panel border border-hairline font-mono text-xs font-semibold">
                        {checkin.captcha.question}
                      </span>
                      <input
                        className="bento-input w-24 py-1.5 text-xs font-mono"
                        placeholder="输入答案"
                        value={captchaAnswer}
                        onChange={(e) => setCaptchaAnswer(e.target.value)}
                        autoFocus
                        required
                      />
                      <button type="submit" className="bento-btn-primary py-1.5 px-3 text-xs" disabled={checkin.submitting}>
                        确认签到
                      </button>
                      <button
                        type="button"
                        className="bento-btn-ghost py-1.5 px-2.5 text-xs"
                        onClick={() => setCaptchaPopoverOpen(false)}
                      >
                        收起
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Cell 2 (5 cols): Traffic SVG Ring */}
        <section
          className="bento-card bento-card-interactive md:col-span-5 p-6 flex flex-col justify-between gap-4 cursor-pointer"
          onClick={() => onNavigate("traffic")}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">TRAFFIC QUOTA</div>
              <h3 className="text-base font-semibold mt-0.5">流量配额状态</h3>
              <p className="text-xs text-ink-muted mt-1">
                {quota?.enabled
                  ? `${formatGiB(quota.usedBytes)} / ${formatGiB(quota.limitBytes)}`
                  : "当前周期不限制播放流量"}
              </p>
            </div>
            <RingGauge
              percent={quota?.enabled ? quota.usagePercent : 0}
              label={quota?.enabled ? `${quota.usagePercent}%` : "∞"}
              sublabel={quota?.enabled ? "已用" : "畅享"}
              colorClass={quota?.exhausted ? "text-err" : quota && quota.usagePercent >= 80 ? "text-warn" : "text-ok"}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-ink-muted pt-3 border-t border-hairline">
            <span>{quota?.resetAt ? `重置 ${new Date(quota.resetAt).toLocaleDateString()}` : "查看各线路流量明细"}</span>
            <span className="inline-flex items-center gap-0.5 font-medium text-accent">
              详情 <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </section>

        {/* Cell 3 (5 cols): Live Server Telemetry & Ping */}
        <section className="bento-card md:col-span-5 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">EDGE ROUTES</div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-bold tabular-nums">{overview?.serverCount ?? 0}</span>
                <span className="text-xs text-ink-muted">条可用播放线路</span>
              </div>
            </div>
            <button
              type="button"
              className="bento-btn-ghost text-xs py-1.5 px-2.5"
              disabled={probing}
              onClick={onRunPing}
            >
              {probing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 text-accent" />}
              测速
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-2.5 py-1 text-ink-muted whitespace-nowrap shrink-0">
              <span className={`w-1.5 h-1.5 rounded-full ${fastestLatency ? "bg-ok" : "bg-accent"}`} />
              {fastestLatency
                ? `最快响应 ${fastestLatency.latencyMs} ms`
                : overview?.appleTvAvailable
                  ? "支持 Emby / Apple TV"
                  : "支持 Emby 多端直连"}
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-0.5 font-medium text-accent hover:underline"
              onClick={() => onNavigate("clients")}
            >
              导入客户端 <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Cell 4 (7 cols): Renewal & Points Exchange */}
        <section className="bento-card md:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">RENEWAL & REWARDS</div>
              <h3 className="text-base font-semibold flex items-center gap-1.5 mt-0.5">
                <Gift className="w-4 h-4 text-accent" />
                续期码兑换与积分续期
              </h3>
            </div>
            {renewal.benefits?.pointsRenewEnabled && (
              <button
                type="button"
                className="bento-btn-ghost text-xs"
                disabled={renewal.submitting || balance < (renewal.benefits.pointsRenewCost ?? 0)}
                onClick={() => void handleExchangePoints()}
              >
                {renewal.benefits.pointsRenewCost} 积分 → +{renewal.benefits.pointsRenewDays} 天
              </button>
            )}
          </div>

          {renewal.error && <p className="text-xs text-err">{renewal.error.message}</p>}

          <form onSubmit={handleRedeem} className="flex gap-2">
            <input
              className="bento-input font-mono text-xs flex-1"
              placeholder="输入续期码立即延长有效期…"
              value={renewCode}
              onChange={(e) => setRenewCode(e.target.value)}
            />
            <button type="submit" className="bento-btn-primary text-xs shrink-0" disabled={renewal.submitting || !renewCode.trim()}>
              兑换
            </button>
          </form>

          {renewal.benefits?.cumulativeRenewEnabled && renewal.benefits.cumulativeRenewThresholdSeconds ? (
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
                <span>观影累计自动续期（达标 +{renewal.benefits.cumulativeRenewExtendDays} 天）</span>
                <span>
                  {((renewal.benefits.accumulatedSeconds ?? 0) / 3600).toFixed(1)}h /{" "}
                  {(renewal.benefits.cumulativeRenewThresholdSeconds / 3600).toFixed(0)}h
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        ((renewal.benefits.accumulatedSeconds ?? 0) /
                          renewal.benefits.cumulativeRenewThresholdSeconds) *
                          100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Native Modules Bento Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono uppercase tracking-wider text-ink-faint">NATIVE MODULES</h3>
          <span className="text-xs text-ink-faint">
            按 <span className="bento-kbd">⌘K</span> 快速跳转任意模块
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {modules
            .filter((m) => !(m.id === "player" && bootstrap && !bootstrap.branding.webPlayerEnabled))
            .map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onNavigate(`mod:${m.id}`)}
                className="bento-card bento-card-interactive p-4 text-left space-y-2.5 group"
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
                    {m.icon}
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-ink-faint group-hover:text-accent transition" />
                </div>
                <div>
                  <div className="text-sm font-semibold">{m.label}</div>
                  <div className="text-[11px] text-ink-muted mt-0.5">{m.desc}</div>
                </div>
              </button>
            ))}
        </div>
      </section>
    </div>
  );
}
