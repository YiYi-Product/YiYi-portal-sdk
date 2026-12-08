import { CalendarCheck2, Coins, Gift, HardDrive, Loader2, Server } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useCheckin, usePortalOverview, useRenewal } from "../hooks";

function formatGiB(bytes: number | null | undefined): string {
  if (bytes == null) return "无限制";
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GiB`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "永久有效";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
}

export function OverviewPage() {
  const { overview, loading, reload } = usePortalOverview();
  const checkin = useCheckin();
  const renewal = useRenewal();

  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [renewCode, setRenewCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const handleCheckin = async (e: FormEvent) => {
    e.preventDefault();
    const res = await checkin.submit(captchaAnswer);
    if (res) {
      setCaptchaAnswer("");
      setNotice(`签到成功！获得 ${res.reward} 积分，当前余额 ${res.balance}。`);
      await reload();
    }
  };

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!renewCode.trim()) return;
    const res = await renewal.redeemCode(renewCode.trim());
    if (res) {
      setRenewCode("");
      setNotice(`续期成功！已延长 ${res.extendedByDays} 天。`);
      await reload();
    }
  };

  const handleExchange = async () => {
    const res = await renewal.exchangePoints();
    if (res) {
      setNotice(`兑换成功！消耗 ${res.pointsCost} 积分延长 ${res.durationDays} 天。`);
      await reload();
    }
  };

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载门户概览...
      </div>
    );
  }

  const profile = overview?.profile;
  const quota = overview?.trafficQuota;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-control border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {notice}
        </div>
      )}

      {/* Key metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="portal-card p-5 space-y-1">
          <div className="text-xs text-ink-muted flex items-center gap-1.5">
            <CalendarCheck2 className="w-4 h-4 text-accent" />
            账号有效期
          </div>
          <div className="text-xl font-bold">{formatDate(profile?.expiresAt)}</div>
          <div className="text-xs text-ink-muted">
            {profile?.expired ? "已过期" : profile?.inGracePeriod ? "宽限期内" : "状态正常"}
          </div>
        </div>

        <div className="portal-card p-5 space-y-1">
          <div className="text-xs text-ink-muted flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-warning" />
            积分余额
          </div>
          <div className="text-xl font-bold">{checkin.calendar?.balance ?? renewal.benefits?.balance ?? 0}</div>
          <div className="text-xs text-ink-muted">
            {checkin.calendar?.checkedInToday ? "今日已签到" : "今日尚未签到"}
          </div>
        </div>

        <div className="portal-card p-5 space-y-1">
          <div className="text-xs text-ink-muted flex items-center gap-1.5">
            <HardDrive className="w-4 h-4 text-accent" />
            流量配额
          </div>
          <div className="text-xl font-bold">
            {quota?.enabled ? `${quota.usagePercent}%` : "不限流"}
          </div>
          <div className="text-xs text-ink-muted">
            {quota?.enabled ? `已用 ${formatGiB(quota.usedBytes)} / ${formatGiB(quota.limitBytes)}` : "畅享观看"}
          </div>
        </div>

        <div className="portal-card p-5 space-y-1">
          <div className="text-xs text-ink-muted flex items-center gap-1.5">
            <Server className="w-4 h-4 text-success" />
            可用线路数
          </div>
          <div className="text-xl font-bold">{overview?.serverCount ?? 0}</div>
          <div className="text-xs text-ink-muted">
            {overview?.appleTvAvailable ? "支持 Apple TV 线路" : "支持 Emby 客户端直连"}
          </div>
        </div>
      </div>

      {/* Daily Check-in + Renewal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {checkin.calendar?.enabled && (
          <section className="portal-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold flex items-center gap-2">
                <CalendarCheck2 className="w-4 h-4 text-accent" />
                每日签到
              </h2>
              <span className="text-xs text-ink-muted">
                奖励 {checkin.calendar.rewardMin}~{checkin.calendar.rewardMax} 积分
              </span>
            </div>

            {checkin.error && (
              <div className="text-xs text-danger">{checkin.error.message}</div>
            )}

            {checkin.calendar.checkedInToday ? (
              <div className="rounded-control bg-success/10 border border-success/30 p-3 text-sm text-success">
                今日已完成签到（+{checkin.calendar.todayReward ?? 0} 积分）。
              </div>
            ) : !checkin.captcha ? (
              <button
                type="button"
                className="portal-btn"
                onClick={() => void checkin.loadCaptcha()}
              >
                获取签到验证码
              </button>
            ) : (
              <form onSubmit={handleCheckin} className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-2 rounded-control bg-surface-muted font-mono text-sm">
                  {checkin.captcha.question}
                </span>
                <input
                  className="portal-input w-28"
                  placeholder="答案"
                  value={captchaAnswer}
                  onChange={(e) => setCaptchaAnswer(e.target.value)}
                  required
                />
                <button type="submit" className="portal-btn" disabled={checkin.submitting}>
                  签到
                </button>
              </form>
            )}
          </section>
        )}

        <section className="portal-card p-5 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Gift className="w-4 h-4 text-accent" />
            账号续期与积分兑换
          </h2>

          {renewal.error && (
            <div className="text-xs text-danger">{renewal.error.message}</div>
          )}

          <form onSubmit={handleRedeem} className="flex gap-2">
            <input
              className="portal-input flex-1"
              placeholder="输入续期码"
              value={renewCode}
              onChange={(e) => setRenewCode(e.target.value)}
            />
            <button type="submit" className="portal-btn" disabled={renewal.submitting}>
              兑换续期码
            </button>
          </form>

          {renewal.benefits?.pointsRenewEnabled && (
            <div className="flex items-center justify-between pt-3 border-t border-border gap-3">
              <div className="text-xs text-ink-muted">
                消耗 <strong className="text-ink">{renewal.benefits.pointsRenewCost}</strong> 积分，延长{" "}
                <strong className="text-ink">{renewal.benefits.pointsRenewDays}</strong> 天有效期
              </div>
              <button
                type="button"
                className="portal-btn-secondary text-xs shrink-0"
                disabled={
                  renewal.submitting ||
                  (renewal.benefits.balance ?? 0) < (renewal.benefits.pointsRenewCost ?? 0)
                }
                onClick={() => void handleExchange()}
              >
                积分兑换续期
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
