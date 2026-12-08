import { Activity, Check, Copy, ExternalLink, Loader2, Server } from "lucide-react";
import { useState } from "react";
import { useClients } from "../hooks";

export function ClientsPage() {
  const { embyConfig, importApps, latencies, loading, error, probeLatencies, buildSafeImportUrl } =
    useClients();
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(text);
      setTimeout(() => setCopiedUrl(null), 1500);
    } catch {
      // Clipboard unavailable in insecure context
    }
  };

  const handleProbe = async () => {
    setProbing(true);
    try {
      await probeLatencies();
    } finally {
      setProbing(false);
    }
  };

  if (loading && !embyConfig) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载客户端配置...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">客户端接入线路</h2>
          <p className="text-xs text-ink-muted">
            Emby 账号名：<span className="font-mono text-ink">{embyConfig?.username}</span>
          </p>
        </div>
        <button type="button" className="portal-btn-secondary text-xs" onClick={handleProbe} disabled={probing}>
          {probing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
          一键测速
        </button>
      </div>

      {error && (
        <div className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          {error.message}
        </div>
      )}

      {embyConfig?.playbackBlockCode && (
        <div className="rounded-control border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
          当前播放受限：{embyConfig.playbackBlockCode}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(embyConfig?.servers ?? []).map((srv) => {
          const latency = latencies[srv.url];
          return (
            <div key={`${srv.id ?? srv.url}`} className="portal-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-semibold flex items-center gap-2">
                    <Server className="w-4 h-4 text-accent" />
                    {srv.name}
                  </div>
                  {srv.remark && <p className="text-xs text-ink-muted">{srv.remark}</p>}
                </div>
                {latency && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      latency.reachable
                        ? "bg-success/15 text-success"
                        : "bg-danger/15 text-danger"
                    }`}
                  >
                    {latency.reachable ? `${latency.latencyMs} ms` : "超时"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-control bg-surface-muted px-3 py-2 text-xs font-mono">
                <span className="truncate flex-1">{srv.url}</span>
                <button
                  type="button"
                  className="text-ink-muted hover:text-ink"
                  aria-label={`复制 ${srv.name} 地址`}
                  onClick={() => void handleCopy(srv.url)}
                >
                  {copiedUrl === srv.url ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {importApps && importApps.apps.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {importApps.apps.map((app) => {
                    const href = buildSafeImportUrl(app.importUrlTemplate, {
                      serverUrl: srv.url,
                      serverName: srv.name,
                      username: embyConfig?.username,
                    });
                    if (!href) return null;
                    return (
                      <a
                        key={`${srv.url}-${app.id}`}
                        href={href}
                        className="portal-btn-secondary text-xs py-1 px-2.5"
                      >
                        <ExternalLink className="w-3 h-3" />
                        导入 {app.name}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
