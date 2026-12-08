import type { PortalBootstrap } from "@yiyi/portal-sdk";
import { BarChart3, Check, Clock, Copy, Heart, Loader2, Plus, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { useInvitations, useTraffic, useWatchAndFavorites } from "../hooks";

function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return "无限制";
  const gib = bytes / (1024 * 1024 * 1024);
  if (gib >= 1) return `${gib.toFixed(2)} GiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export function HistoryView() {
  const { history, favorites, summary, loading, error, deleteHistoryItem, removeFavorite } =
    useWatchAndFavorites(30);

  if (loading && history.length === 0 && favorites.items.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        加载观影历史与收藏…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">LIBRARY ACTIVITY</div>
          <h2 className="text-xl font-semibold tracking-tight">观影记录与收藏</h2>
        </div>
        {summary && (
          <div className="bento-card px-4 py-2 text-xs flex items-center gap-2 tabular-nums">
            <span className="text-ink-muted">累计观看</span>
            <strong className="text-sm text-accent">{(summary.totalWatchedMs / 3600_000).toFixed(1)} 小时</strong>
          </div>
        )}
      </div>

      {error && <div className="bento-card p-4 border-err/40 text-sm text-err">{error.message}</div>}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Clock className="w-4 h-4 text-accent" />
          最近观看 ({history.length})
        </h3>
        <div className="bento-card divide-y divide-hairline overflow-hidden">
          {history.map((item) => {
            const pct =
              item.durationSeconds && item.durationSeconds > 0
                ? Math.min(100, Math.round(((item.progressSeconds ?? 0) / item.durationSeconds) * 100))
                : item.isCompleted
                  ? 100
                  : 0;
            return (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4 hover:bg-subtle/40 transition">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm truncate">{item.mediaTitle}</span>
                    {item.mediaSubTitle && (
                      <span className="rounded-md bg-subtle px-2 py-0.5 text-[11px] text-ink-muted shrink-0">
                        {item.mediaSubTitle}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-ink-faint">
                    <span>{item.mediaType}</span>
                    <span>{new Date(item.watchedAt).toLocaleString()}</span>
                    <span>{item.isCompleted ? "已完成" : `进度 ${pct}%`}</span>
                  </div>
                  <div className="h-1 max-w-xs rounded-full bg-subtle overflow-hidden">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteHistoryItem(item.id)}
                  aria-label={`删除 ${item.mediaTitle}`}
                  className="bento-btn-ghost p-2 text-ink-faint hover:text-err shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
          {history.length === 0 && <div className="p-8 text-center text-xs text-ink-faint">暂无观影历史记录</div>}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Heart className="w-4 h-4 text-err" />
            我的收藏 ({favorites.items.length})
          </h3>
          {favorites.truncated && <span className="text-xs text-warn">仅展示前 {favorites.limit} 条</span>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {favorites.items.map((fav) => (
            <div key={fav.itemId} className="bento-card p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-sm truncate">{fav.title || fav.itemId}</div>
                <div className="text-xs text-ink-faint mt-0.5">
                  {fav.mediaType || "Media"} {fav.releaseDate ? `· ${fav.releaseDate}` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void removeFavorite(fav.itemId)}
                aria-label={`取消收藏 ${fav.title || fav.itemId}`}
                className="bento-btn-ghost p-1.5 text-ink-faint hover:text-err shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {favorites.items.length === 0 && (
            <div className="bento-card p-8 text-center text-xs text-ink-faint sm:col-span-2 lg:col-span-3">
              暂无收藏影片
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function TrafficView() {
  const [period, setPeriod] = useState<"DAY" | "WEEK" | "MONTH">("MONTH");
  const { quota, routes, loading, error } = useTraffic(period);

  if (loading && !quota) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        加载流量明细…
      </div>
    );
  }

  const totalRouteBytes = routes.reduce((acc, r) => acc + (r.bytesSent || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">BANDWIDTH ANALYTICS</div>
          <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-accent" />
            流量配额与线路明细
          </h2>
        </div>
        <div className="inline-flex gap-1 rounded-xl bg-subtle p-1 text-xs">
          {(["DAY", "WEEK", "MONTH"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-lg px-3 py-1 font-medium transition ${
                period === p ? "bg-panel text-ink shadow-sm" : "text-ink-muted"
              }`}
            >
              {p === "DAY" ? "今日" : p === "WEEK" ? "本周" : "本月"}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="bento-card p-4 border-err/40 text-sm text-err">{error.message}</div>}

      {quota && (
        <div className="bento-card p-6 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs text-ink-muted">总周期配额（{quota.periodType || "无限制"}）</span>
            <span className="text-lg font-bold tabular-nums">
              {formatBytes(quota.usedBytes)} / {formatBytes(quota.limitBytes)}
            </span>
          </div>
          {quota.enabled && (
            <div className="h-2.5 w-full rounded-full bg-subtle overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${quota.exhausted ? "bg-err" : "bg-accent"}`}
                style={{ width: `${Math.min(100, quota.usagePercent)}%` }}
              />
            </div>
          )}
          <div className="flex flex-wrap justify-between text-xs text-ink-faint tabular-nums">
            <span>剩余：{quota.enabled ? formatBytes(quota.remainingBytes) : "不限流"}</span>
            {quota.resetAt && <span>下次重置：{new Date(quota.resetAt).toLocaleString()}</span>}
          </div>
        </div>
      )}

      <div className="bento-card p-6 space-y-4">
        <h3 className="text-sm font-semibold">各线路流量分布</h3>
        <div className="space-y-3.5">
          {routes.map((r) => {
            const share = totalRouteBytes > 0 ? Math.round((r.bytesSent / totalRouteBytes) * 100) : 0;
            return (
              <div key={`${r.routeType}:${r.routeKey}`} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-ink">{r.nodeId || r.routeKey}</span>
                    <span className="whitespace-nowrap shrink-0 rounded bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
                      {r.routeType}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-ink-muted">
                    {formatBytes(r.bytesSent)} ({share}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                  <div className="h-full rounded-full bg-accent/80" style={{ width: `${share}%` }} />
                </div>
              </div>
            );
          })}
          {routes.length === 0 && <p className="text-xs text-ink-faint py-4 text-center">当前周期暂无流量消耗</p>}
        </div>
      </div>
    </div>
  );
}

export function InvitationsView({ bootstrap }: { bootstrap: PortalBootstrap | null }) {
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
      setTimeout(() => setCopiedCode(null), 1600);
    } catch {
      // ignore
    }
  };

  if (loading && !info) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        加载邀请数据…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">INVITATIONS</div>
          <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-accent" />
            邀请好友
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            {settings?.enabled
              ? `受邀好友获赠 ${settings.accountDurationDays} 天有效期，邀请码 ${settings.codeExpiresInDays} 天内有效`
              : "站点当前未开放用户邀请"}
          </p>
        </div>
        {settings?.enabled && (
          <button
            type="button"
            className="bento-btn-primary text-xs"
            disabled={creating || (info?.remainingQuota ?? 0) <= 0}
            onClick={() => void createCode()}
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            生成邀请码（剩 {info?.remainingQuota ?? 0}）
          </button>
        )}
      </div>

      {error && <div className="bento-card p-4 border-err/40 text-sm text-err">{error.message}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bento-card p-5 space-y-3">
          <h3 className="text-sm font-semibold">可用邀请码 ({info?.availableCodes.length ?? 0})</h3>
          <div className="space-y-2">
            {(info?.availableCodes ?? []).map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-xl bg-subtle px-3.5 py-2.5 gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold truncate">{item.code}</div>
                  {item.expiresAt && (
                    <div className="text-[11px] text-ink-faint">
                      有效至 {new Date(item.expiresAt).toLocaleDateString()}
                    </div>
                  )}
                </div>
                <button type="button" className="bento-btn-ghost py-1.5 px-2.5 text-xs shrink-0" onClick={() => void handleCopy(item.code)}>
                  {copiedCode === item.code ? <Check className="w-3.5 h-3.5 text-ok" /> : <Copy className="w-3.5 h-3.5" />}
                  复制链接
                </button>
              </div>
            ))}
            {(info?.availableCodes.length ?? 0) === 0 && (
              <p className="text-xs text-ink-faint py-4 text-center">暂无未使用的邀请码</p>
            )}
          </div>
        </div>

        <div className="bento-card p-5 space-y-3">
          <h3 className="text-sm font-semibold">成功邀请成员 ({info?.successfulInviteCount ?? 0})</h3>
          <div className="divide-y divide-hairline">
            {(info?.recentInvites ?? []).map((inv) => (
              <div key={inv.userId} className="py-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-ink">{inv.username}</span>
                <span className="text-ink-faint tabular-nums">{new Date(inv.createdAt).toLocaleDateString()}</span>
              </div>
            ))}
            {(info?.recentInvites.length ?? 0) === 0 && (
              <p className="text-xs text-ink-faint py-4 text-center">暂无成功邀请记录</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
