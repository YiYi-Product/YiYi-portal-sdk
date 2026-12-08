import type { EmbyClientConfig, ImportAppList, ServerLatencyResult } from "@yiyi/portal-sdk";
import { usePortalClient } from "@yiyi/portal-sdk/react";
import { Activity, Check, Copy, ExternalLink, KeyRound, Loader2, ShieldCheck, X } from "lucide-react";
import { useState, type FormEvent } from "react";

export function QuickConnectModal({
  open,
  onClose,
  embyConfig,
  importApps,
  latencies,
  onProbe,
}: {
  open: boolean;
  onClose: () => void;
  embyConfig: EmbyClientConfig | null;
  importApps: ImportAppList | null;
  latencies: Record<string, ServerLatencyResult>;
  onProbe: () => Promise<void>;
}) {
  const client = usePortalClient();
  const [selectedUrl, setSelectedUrl] = useState<string>("");
  const [password, setPassword] = useState("");
  const [verifiedPassword, setVerifiedPassword] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);

  if (!open) return null;

  const servers = embyConfig?.servers ?? [];
  const activeServer = servers.find((s) => s.url === selectedUrl) ?? servers[0] ?? null;
  const allowImport = importApps && (!importApps.enabled || importApps.mode === "WHITELIST");

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setVerifying(true);
    setVerifyErr(null);
    try {
      await client.me.verifyPassword(password);
      setVerifiedPassword(password);
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : "密码校验失败");
    } finally {
      setVerifying(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="cinema-card-gold rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.22em] text-gold">QUICK CONNECT</div>
            <h3 className="font-display text-2xl font-bold mt-0.5">影院客户端快速接入</h3>
            <p className="text-xs text-ash mt-1">
              Emby 账号：<span className="font-mono text-ivory">{embyConfig?.username || "—"}</span>
            </p>
          </div>
          <button type="button" className="cinema-btn-ghost p-2" onClick={onClose} aria-label="关闭">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Server picker + ping */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-widest text-ash">选择播放线路</span>
            <button
              type="button"
              className="cinema-btn-ghost text-xs py-1.5"
              disabled={probing}
              onClick={() => {
                setProbing(true);
                void onProbe().finally(() => setProbing(false));
              }}
            >
              {probing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 text-gold" />}
              实时测速
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {servers.map((srv) => {
              const isSelected = activeServer?.url === srv.url;
              const lat = latencies[srv.url];
              return (
                <button
                  key={srv.id ?? srv.url}
                  type="button"
                  onClick={() => setSelectedUrl(srv.url)}
                  className={`text-left rounded-xl p-3.5 border transition ${
                    isSelected
                      ? "border-gold bg-gold/10"
                      : "border-white/10 bg-white/[0.03] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm truncate">{srv.name}</span>
                    {lat && (
                      <span
                        className={`text-[11px] font-mono px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                          lat.reachable ? "bg-emerald-500/20 text-emerald-300" : "bg-crimson/20 text-red-300"
                        }`}
                      >
                        {lat.reachable ? `${lat.latencyMs}ms` : "超时"}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-ash font-mono truncate mt-1">{srv.url}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Copy URL + Verified 1-Click Import */}
        {activeServer && (
          <div className="space-y-4 rounded-xl bg-black/40 border border-white/10 p-4">
            <div className="flex items-center justify-between gap-2">
              <code className="text-xs text-gold truncate">{activeServer.url}</code>
              <button
                type="button"
                className="cinema-btn-ghost text-xs py-1 px-2.5 shrink-0"
                onClick={() => void handleCopy(activeServer.url)}
              >
                {copied === activeServer.url ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                复制地址
              </button>
            </div>

            {allowImport && importApps && importApps.apps.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-3">
                <div className="flex items-center gap-2 text-xs text-ivory font-medium">
                  <KeyRound className="w-3.5 h-3.5 text-gold" />
                  一键导入客户端（先校验登录密码以安全写入凭据）
                </div>

                {verifiedPassword === null ? (
                  <form onSubmit={handleVerify} className="flex flex-wrap gap-2">
                    <input
                      type="password"
                      className="cinema-input flex-1 min-w-[180px]"
                      placeholder="输入当前账号密码进行安全确认"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button type="submit" className="cinema-btn-gold" disabled={verifying}>
                      {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
                      验证并解锁导入
                    </button>
                    {verifyErr && <p className="w-full text-xs text-red-400">{verifyErr}</p>}
                  </form>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                      <ShieldCheck className="w-4 h-4" />
                      密码已通过校验，点击下方客户端直接唤起导入：
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {importApps.apps.map((app) => {
                        const safeHref = client.clients.buildSafeImportUrl(app.importUrlTemplate, {
                          serverUrl: activeServer.url,
                          serverName: activeServer.name,
                          username: embyConfig?.username,
                          password: verifiedPassword,
                        });
                        if (!safeHref) return null;
                        return (
                          <a key={String(app.id)} href={safeHref} className="cinema-btn-primary text-xs py-2 px-3.5">
                            <ExternalLink className="w-3.5 h-3.5" />
                            导入至 {app.name}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
