import { BarChart3, Loader2 } from "lucide-react";
import { useState } from "react";
import { useTraffic } from "../hooks";

function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return "无限制";
  const gib = bytes / (1024 * 1024 * 1024);
  if (gib >= 1) return `${gib.toFixed(2)} GiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export function TrafficPage() {
  const [period, setPeriod] = useState<"DAY" | "WEEK" | "MONTH">("MONTH");
  const { quota, routes, loading, error } = useTraffic(period);

  if (loading && !quota) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载流量统计...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-accent" />
          流量配额与线路明细
        </h2>
        <div className="flex gap-1 bg-surface-muted p-1 rounded-control text-xs">
          {(["DAY", "WEEK", "MONTH"] as const).map((p) => (
            <button
              key={p}
              type="button"
              className={`px-2.5 py-1 rounded-lg ${
                period === p ? "bg-accent text-accent-fg font-semibold" : "text-ink-muted"
              }`}
              onClick={() => setPeriod(p)}
            >
              {p === "DAY" ? "今日" : p === "WEEK" ? "本周" : "本月"}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          {error.message}
        </div>
      )}

      {quota && (
        <div className="portal-card p-5 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-muted">总周期配额（{quota.periodType || "无限制"}）</span>
            <span className="font-semibold">
              {formatBytes(quota.usedBytes)} / {formatBytes(quota.limitBytes)}
            </span>
          </div>
          {quota.enabled && (
            <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
              <div
                className={`h-full rounded-full ${quota.exhausted ? "bg-danger" : "bg-accent"}`}
                style={{ width: `${Math.min(100, quota.usagePercent)}%` }}
              />
            </div>
          )}
          <div className="text-xs text-ink-muted flex justify-between">
            <span>剩余：{quota.enabled ? formatBytes(quota.remainingBytes) : "不限流"}</span>
            {quota.resetAt && <span>重置时间：{new Date(quota.resetAt).toLocaleString()}</span>}
          </div>
        </div>
      )}

      <div className="portal-card p-5 space-y-3">
        <h3 className="text-sm font-semibold">各线路消耗</h3>
        <div className="divide-y divide-border">
          {routes.map((r) => (
            <div key={`${r.routeType}:${r.routeKey}`} className="py-2.5 flex items-center justify-between text-sm">
              <div>
                <span className="font-medium">{r.nodeId || r.routeKey}</span>
                <span className="ml-2 text-xs text-ink-muted">{r.routeType}</span>
              </div>
              <span className="font-mono text-xs">{formatBytes(r.bytesSent)}</span>
            </div>
          ))}
          {routes.length === 0 && (
            <p className="text-sm text-ink-muted py-4">当前周期暂无流量记录。</p>
          )}
        </div>
      </div>
    </div>
  );
}
