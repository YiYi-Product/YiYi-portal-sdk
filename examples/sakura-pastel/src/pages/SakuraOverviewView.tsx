import type { PortalBootstrap } from "@yiyi/portal-sdk";
import {
  Cloud,
  Film,
  Gift,
  HardDrive,
  Loader2,
  Play,
  Shield,
  Sparkles,
  Tv,
  Zap,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { CheckinStampCalendar } from "../components/CheckinStampCalendar";
import { SAKURA_MODULE_META, type SakuraModuleId } from "../components/SakuraNativeModulePanel";
import { getTimeGreeting, useCheckin, usePortalClient, usePortalOverview, useRenewal } from "../hooks";

function formatGiB(bytes: number | null | undefined): string {
  if (bytes == null) return "无限制";
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GiB`;
}

export function SakuraOverviewView({
  bootstrap,
  onOpenConnectDrawer,
  onOpenModule,
}: {
  bootstrap: PortalBootstrap | null;
  onOpenConnectDrawer: () => void;
  onOpenModule: (mod: SakuraModuleId) => void;
}) {
  const client = usePortalClient();
  const { overview, loading, reload } = usePortalOverview();
  const checkin = useCheckin();
  const renewal = useRenewal();
  const { greeting } = getTimeGreeting();

  const [renewCode, setRenewCode] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!renewCode.trim()) return;
    const res = await renewal.redeemCode(renewCode.trim());
    if (res) {
      setRenewCode("");
      setToast(`续期成功！有效期延长了 ${res.extendedByDays} 天~`);
      await reload();
    }
  };

  const handleExchange = async () => {
    const res = await renewal.exchangePoints();
    if (res) {
      setToast(`积分兑换成功！消耗 ${res.pointsCost} 分延长 ${res.durationDays} 天~`);
      await reload();
    }
  };

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center py-24 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-sakura-500" />
        正在整理你的追番花园…
      </div>
    );
  }

  const profile = overview?.profile;
  const quota = overview?.trafficQuota;
  const balance = checkin.calendar?.balance ?? renewal.benefits?.balance ?? 0;
  const avatarSrc = profile?.avatarUrl ? client.resolveUrl(profile.avatarUrl) : null;
  const moduleIcons: Record<Exclude<SakuraModuleId, "sessions">, React.ReactNode> = {
    player: <Play className="w-4 h-4" />,
    subscriptions: <Film className="w-4 h-4" />,
    cloud: <Cloud className="w-4 h-4" />,
    appletv: <Tv className="w-4 h-4" />,
    security: <Shield className="w-4 h-4" />,
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="sakura-card px-5 py-3.5 bg-emerald-50/90 border-emerald-200 text-emerald-700 text-sm font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            {toast}
          </span>
          <button type="button" className="text-xs underline" onClick={() => setToast(null)}>
            知道了
          </button>
        </div>
      )}

      {/* Hero Welcome Ribbon */}
      <section className="sakura-card p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {avatarSrc ? (
            <img src={avatarSrc} alt={profile?.username || "Avatar"} className="w-16 h-16 rounded-full object-cover border-2 border-pink-200 shadow-md" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-sakura-500 to-wisteria-500 text-white flex items-center justify-center text-2xl font-bold shadow-md shrink-0">
              {(profile?.username || "S").slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
              {greeting}，{profile?.username || "小伙伴"} ✨
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`whitespace-nowrap shrink-0 rounded-full px-3 py-0.5 font-semibold ${
                  profile?.expired
                    ? "bg-rose-100 text-rose-600"
                    : profile?.inGracePeriod
                      ? "bg-amber-100 text-amber-700"
                      : "bg-sakura-100 text-sakura-600"
                }`}
              >
                {profile?.expired
                  ? "已到期"
                  : profile?.expiresAt
                    ? `有效期至 ${new Date(profile.expiresAt).toLocaleDateString()}`
                    : "永久会员"}
              </span>
              <span className="whitespace-nowrap shrink-0 rounded-full bg-wisteria-100 text-wisteria-600 px-3 py-0.5 font-semibold">
                {overview?.serverCount ?? 0} 条观影专线
              </span>
              <span className="whitespace-nowrap shrink-0 rounded-full bg-amber-100 text-amber-700 px-3 py-0.5 font-semibold inline-flex items-center gap-1">
                <HardDrive className="w-3 h-3" />
                {quota?.enabled ? `流量 ${quota.usagePercent}% (${formatGiB(quota.usedBytes)})` : "无限流量"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button type="button" className="sakura-btn" onClick={onOpenConnectDrawer}>
            <Zap className="w-4 h-4" />
            快速连接客户端
          </button>
          {bootstrap?.branding.webPlayerEnabled !== false && (
            <button type="button" className="sakura-btn-soft" onClick={() => onOpenModule("player")}>
              <Play className="w-4 h-4 text-sakura-500" />
              网页看番
            </button>
          )}
        </div>
      </section>

      {/* Main 2-Column Area: Visual Check-in Stamp Calendar + Renewal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <CheckinStampCalendar
            calendar={checkin.calendar}
            captcha={checkin.captcha}
            submitting={checkin.submitting}
            error={checkin.error}
            onLoadCaptcha={checkin.loadCaptcha}
            onSubmit={checkin.submit}
            onAfterCheckin={async (res) => {
              setToast(`打卡成功！盖下今日樱花印章，获得 +${res.reward} 积分~`);
              await reload();
            }}
          />
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Renewal & Points Exchange */}
          <section className="sakura-card p-6 space-y-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Gift className="w-4 h-4 text-sakura-500" />
              续期小铺与积分兑换
            </h3>
            {renewal.error && <p className="text-xs text-rose-600">{renewal.error.message}</p>}

            <form onSubmit={handleRedeem} className="space-y-2.5">
              <input
                className="sakura-input font-mono text-xs"
                placeholder="输入续期码为账号充能~"
                value={renewCode}
                onChange={(e) => setRenewCode(e.target.value)}
              />
              <button type="submit" className="sakura-btn w-full text-xs" disabled={renewal.submitting || !renewCode.trim()}>
                兑换续期码
              </button>
            </form>

            {renewal.benefits?.pointsRenewEnabled && (
              <div className="rounded-2xl bg-gradient-to-r from-sakura-50 to-wisteria-50 border border-pink-100 p-4 space-y-2.5">
                <div className="text-xs text-ink-muted">
                  消耗 <strong className="text-sakura-600">{renewal.benefits.pointsRenewCost}</strong> 积分，立刻延长{" "}
                  <strong className="text-wisteria-600">{renewal.benefits.pointsRenewDays}</strong> 天追番会员
                </div>
                <button
                  type="button"
                  className="sakura-btn-soft w-full text-xs"
                  disabled={renewal.submitting || balance < (renewal.benefits.pointsRenewCost ?? 0)}
                  onClick={() => void handleExchange()}
                >
                  用积分兑换续期（当前 {balance} 分）
                </button>
              </div>
            )}

            {renewal.benefits?.cumulativeRenewEnabled && renewal.benefits.cumulativeRenewThresholdSeconds ? (
              <div className="space-y-1.5 pt-2 border-t border-pink-100">
                <div className="flex justify-between text-[11px] text-ink-muted">
                  <span>观影时长赠礼（满额 +{renewal.benefits.cumulativeRenewExtendDays} 天）</span>
                  <span className="font-bold text-sakura-600">
                    {((renewal.benefits.accumulatedSeconds ?? 0) / 3600).toFixed(1)}h /{" "}
                    {(renewal.benefits.cumulativeRenewThresholdSeconds / 3600).toFixed(0)}h
                  </span>
                </div>
                <div className="h-2 rounded-full bg-sakura-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sakura-500 to-wisteria-500"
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

          {/* Compact Native Modules Grid */}
          <section className="sakura-card p-6 space-y-3.5">
            <h3 className="text-sm font-bold text-ink">影音与安全传送门</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {(["player", "subscriptions", "cloud", "appletv", "security"] as const)
                .filter((m) => !(m === "player" && bootstrap && !bootstrap.branding.webPlayerEnabled))
                .map((mod) => {
                  const meta = SAKURA_MODULE_META[mod];
                  return (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => onOpenModule(mod)}
                      className="rounded-2xl bg-white/90 border border-pink-100 hover:border-pink-300 p-3 text-left transition hover:-translate-y-0.5 space-y-1.5 shadow-sm"
                    >
                      <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${meta.gradient} text-white flex items-center justify-center`}>
                        {moduleIcons[mod]}
                      </div>
                      <div className="text-xs font-bold text-ink">{meta.title}</div>
                    </button>
                  );
                })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
