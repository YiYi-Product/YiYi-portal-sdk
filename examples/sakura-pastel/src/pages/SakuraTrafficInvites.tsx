import type { PortalBootstrap } from "@yiyi/portal-sdk";
import { BarChart3, Check, Copy, HeartHandshake, Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { useInvitations, useTraffic } from "../hooks";

function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return "无限制";
  const gib = bytes / (1024 * 1024 * 1024);
  if (gib >= 1) return `${gib.toFixed(2)} GiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export function SakuraTrafficView() {
  const [period, setPeriod] = useState<"DAY" | "WEEK" | "MONTH">("MONTH");
  const { quota, routes, loading, error } = useTraffic(period);

  if (loading && !quota) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-sakura-500" />
        加载流量气泡…
      </div>
    );
  }

  const totalBytes = routes.reduce((acc, r) => acc + (r.bytesSent || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold flex items-center gap-2 text-ink">
          <BarChart3 className="w-5 h-5 text-sakura-500" />
          流量配额气泡
        </h2>
        <div className="inline-flex gap-1 rounded-full bg-white/80 border border-pink-100 p-1 text-xs">
          {(["DAY", "WEEK", "MONTH"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-full px-3.5 py-1 font-semibold transition ${
                period === p ? "bg-gradient-to-r from-sakura-500 to-wisteria-500 text-white shadow-sm" : "text-ink-muted"
              }`}
            >
              {p === "DAY" ? "今日" : p === "WEEK" ? "本周" : "本月"}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="sakura-card p-4 border-rose-300 text-sm text-rose-600">{error.message}</div>}

      {quota && (
        <div className="sakura-card p-6 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-ink-muted">总周期配额（{quota.periodType || "不限流"}）</span>
            <span className="font-bold text-sakura-600">
              {formatBytes(quota.usedBytes)} / {formatBytes(quota.limitBytes)}
            </span>
          </div>
          {quota.enabled && (
            <div className="h-3.5 w-full rounded-full bg-sakura-100 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sakura-500 via-fuchsia-400 to-wisteria-500 transition-all"
                style={{ width: `${Math.min(100, quota.usagePercent)}%` }}
              />
            </div>
          )}
          <div className="flex flex-wrap justify-between text-xs text-ink-soft">
            <span>剩余可用：{quota.enabled ? formatBytes(quota.remainingBytes) : "畅享不限流"}</span>
            {quota.resetAt && <span>下次刷新：{new Date(quota.resetAt).toLocaleString()}</span>}
          </div>
        </div>
      )}

      <div className="sakura-card p-6 space-y-4">
        <h3 className="text-sm font-bold text-ink">各线路流量占比</h3>
        <div className="space-y-3.5">
          {routes.map((r) => {
            const pct = totalBytes > 0 ? Math.round((r.bytesSent / totalBytes) * 100) : 0;
            return (
              <div key={`${r.routeType}:${r.routeKey}`} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">
                    {r.nodeId || r.routeKey}
                    <span className="ml-2 whitespace-nowrap shrink-0 inline-block rounded-full bg-sakura-50 px-2 py-0.5 text-[10px] text-ink-soft">
                      {r.routeType}
                    </span>
                  </span>
                  <span className="font-mono font-semibold text-wisteria-600">
                    {formatBytes(r.bytesSent)} · {pct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-wisteria-50 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-pink-400 to-violet-400" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
          {routes.length === 0 && <p className="text-xs text-ink-soft text-center py-4">当前周期暂无流量消耗</p>}
        </div>
      </div>
    </div>
  );
}

export function SakuraInvitationsView({ bootstrap }: { bootstrap: PortalBootstrap | null }) {
  const { settings, info, loading, creating, error, createCode } = useInvitations();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const buildInviteLink = (code: string) => {
    const tpl = bootstrap?.portal.registerUrlTemplate?.trim();
    if (tpl && tpl.includes("{code}")) {
      return tpl.replaceAll("{code}", encodeURIComponent(code));
    }
    return `${window.location.origin}/#/register?code=${encodeURIComponent(code)}`;
  };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(buildInviteLink(code));
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch {
      // ignore
    }
  };

  if (loading && !info) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-sakura-500" />
        加载好友邀请卡…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2 text-ink">
            <HeartHandshake className="w-5 h-5 text-sakura-500" />
            邀请同好一起追番
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            {settings?.enabled
              ? `好友通过邀请码注册可获赠 ${settings.accountDurationDays} 天，邀请码 ${settings.codeExpiresInDays} 天内有效`
              : "站点暂未开放用户邀请功能"}
          </p>
        </div>
        {settings?.enabled && (
          <button
            type="button"
            className="sakura-btn text-xs"
            disabled={creating || (info?.remainingQuota ?? 0) <= 0}
            onClick={() => void createCode()}
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            生成新邀请码（剩 {info?.remainingQuota ?? 0}）
          </button>
        )}
      </div>

      {error && <div className="sakura-card p-4 border-rose-300 text-sm text-rose-600">{error.message}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="sakura-card p-6 space-y-3">
          <h3 className="text-sm font-bold text-ink">未使用邀请码 ({info?.availableCodes.length ?? 0})</h3>
          <div className="space-y-2.5">
            {(info?.availableCodes ?? []).map((item) => (
              <div key={item.id} className="rounded-2xl bg-sakura-50/80 border border-pink-100 px-4 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold text-sakura-600 truncate">{item.code}</div>
                  {item.expiresAt && (
                    <div className="text-[11px] text-ink-soft">有效至 {new Date(item.expiresAt).toLocaleDateString()}</div>
                  )}
                </div>
                <button type="button" className="sakura-btn-soft py-1.5 px-3 text-xs shrink-0" onClick={() => void handleCopy(item.code)}>
                  {copiedCode === item.code ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  复制
                </button>
              </div>
            ))}
            {(info?.availableCodes.length ?? 0) === 0 && (
              <p className="text-xs text-ink-soft text-center py-4">暂无未使用的邀请码</p>
            )}
          </div>
        </div>

        <div className="sakura-card p-6 space-y-3">
          <h3 className="text-sm font-bold text-ink">已加入的好友 ({info?.successfulInviteCount ?? 0})</h3>
          <div className="divide-y divide-pink-100">
            {(info?.recentInvites ?? []).map((inv) => (
              <div key={inv.userId} className="py-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">{inv.username}</span>
                <span className="text-ink-soft">{new Date(inv.createdAt).toLocaleDateString()}</span>
              </div>
            ))}
            {(info?.recentInvites.length ?? 0) === 0 && (
              <p className="text-xs text-ink-soft text-center py-4">快去分享你的第一张邀请卡吧~</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
