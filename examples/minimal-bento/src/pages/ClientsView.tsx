import type { EmbyClientConfig, ImportAppList, ServerLatencyResult, UserMediaLibraryPreference } from "@yiyi/portal-sdk";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  Layers,
  Loader2,
  Server,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { usePortalClient } from "../hooks";

export interface ClientsViewProps {
  embyConfig: EmbyClientConfig | null;
  importApps: ImportAppList | null;
  latencies: Record<string, ServerLatencyResult>;
  loading: boolean;
  probing: boolean;
  errorMessage: string | null;
  onProbe: () => void;
  buildSafeImportUrl: (
    template: string | null | undefined,
    params: { serverUrl: string; serverName?: string; username?: string; password?: string },
  ) => string | null;
}

export function ClientsView({
  embyConfig,
  importApps,
  latencies,
  loading,
  probing,
  errorMessage,
  onProbe,
  buildSafeImportUrl,
}: ClientsViewProps) {
  const client = usePortalClient();
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [libraries, setLibraries] = useState<UserMediaLibraryPreference[]>([]);
  const [savingLibs, setSavingLibs] = useState(false);

  // Safe password-verified client import dialog
  const [pendingImport, setPendingImport] = useState<{
    appName: string;
    template: string;
    serverUrl: string;
    serverName: string;
  } | null>(null);
  const [verifyPwd, setVerifyPwd] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void client.libraries
      .list()
      .then((list) => {
        if (active) setLibraries([...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [client]);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(text);
      setTimeout(() => setCopiedUrl(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const persistLibraries = async (next: UserMediaLibraryPreference[]) => {
    const normalized = next.map((lib, idx) => ({ ...lib, sortOrder: idx + 1 }));
    setLibraries(normalized);
    setSavingLibs(true);
    try {
      await client.libraries.save(
        normalized.map((l) => ({
          mediaLibraryId: l.mediaLibraryId,
          hidden: l.hidden,
          sortOrder: l.sortOrder,
        })),
      );
    } finally {
      setSavingLibs(false);
    }
  };

  const toggleLibrary = (id: number) => {
    void persistLibraries(libraries.map((l) => (l.mediaLibraryId === id ? { ...l, hidden: !l.hidden } : l)));
  };

  const moveLibrary = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= libraries.length) return;
    const copy = [...libraries];
    const [moved] = copy.splice(index, 1);
    if (!moved) return;
    copy.splice(target, 0, moved);
    void persistLibraries(copy);
  };

  const handleVerifiedImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingImport || !verifyPwd) return;
    setVerifying(true);
    setVerifyErr(null);
    try {
      await client.me.verifyPassword(verifyPwd);
      const href = buildSafeImportUrl(pendingImport.template, {
        serverUrl: pendingImport.serverUrl,
        serverName: pendingImport.serverName,
        username: embyConfig?.username,
        password: verifyPwd,
      });
      setVerifyPwd("");
      setPendingImport(null);
      if (href) {
        window.location.href = href;
      }
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : "密码校验失败，请重试");
    } finally {
      setVerifying(false);
    }
  };

  if (loading && !embyConfig) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        加载 Emby 线路配置…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">EMBY CONNECT</div>
          <h2 className="text-xl font-semibold tracking-tight">客户端接入线路</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            登录用户名：<span className="font-mono font-semibold text-ink">{embyConfig?.username}</span>
          </p>
        </div>
        <button type="button" className="bento-btn-ghost text-xs" onClick={onProbe} disabled={probing}>
          {probing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 text-accent" />}
          全线路延迟测速
        </button>
      </div>

      {errorMessage && <div className="bento-card p-4 border-err/40 text-sm text-err">{errorMessage}</div>}
      {embyConfig?.playbackBlockCode && (
        <div className="bento-card p-4 border-warn/40 text-sm text-warn">
          当前播放受限：{embyConfig.playbackBlockCode}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(embyConfig?.servers ?? []).map((srv) => {
          const lat = latencies[srv.url];
          return (
            <div key={srv.id ?? srv.url} className="bento-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold flex items-center gap-2 text-sm">
                    <Server className="w-4 h-4 text-accent shrink-0" />
                    <span className="truncate">{srv.name}</span>
                  </div>
                  {srv.remark && <p className="text-xs text-ink-muted mt-1">{srv.remark}</p>}
                </div>
                {lat ? (
                  <span
                    className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-mono font-semibold tabular-nums ${
                      lat.reachable ? "bg-ok/15 text-ok" : "bg-err/15 text-err"
                    }`}
                  >
                    {lat.reachable ? `${lat.latencyMs} ms` : "不可达"}
                  </span>
                ) : (
                  <span className="whitespace-nowrap shrink-0 rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-mono text-ink-faint">
                    {srv.status || "ONLINE"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-subtle px-3 py-2 text-xs font-mono">
                <span className="truncate flex-1 text-ink-muted">{srv.url}</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(srv.url)}
                  aria-label={`复制 ${srv.name} 地址`}
                  className="text-ink-muted hover:text-ink p-1"
                >
                  {copiedUrl === srv.url ? <Check className="w-3.5 h-3.5 text-ok" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {importApps && importApps.apps.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {importApps.apps.map((app) => {
                    const needsPwd = Boolean(app.importUrlTemplate?.includes("{password}"));
                    if (needsPwd && app.importUrlTemplate) {
                      return (
                        <button
                          key={`${srv.url}-${app.id}`}
                          type="button"
                          className="bento-btn-ghost text-xs py-1.5 px-2.5"
                          onClick={() => {
                            setVerifyPwd("");
                            setVerifyErr(null);
                            setPendingImport({
                              appName: app.name,
                              template: app.importUrlTemplate!,
                              serverUrl: srv.url,
                              serverName: srv.name,
                            });
                          }}
                        >
                          <KeyRound className="w-3 h-3 text-accent" />
                          一键导入 {app.name}
                        </button>
                      );
                    }
                    const href = buildSafeImportUrl(app.importUrlTemplate, {
                      serverUrl: srv.url,
                      serverName: srv.name,
                      username: embyConfig?.username,
                    });
                    if (!href) return null;
                    return (
                      <a key={`${srv.url}-${app.id}`} href={href} className="bento-btn-ghost text-xs py-1.5 px-2.5">
                        <ExternalLink className="w-3 h-3 text-accent" />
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

      {/* Media Library Visibility & Sort Order */}
      {libraries.length > 0 && (
        <section className="bento-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <Layers className="w-4 h-4 text-accent" />
                媒体库可见性与排序
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">控制 Emby 客户端中展示的媒体库顺序与隐藏状态。</p>
            </div>
            {savingLibs && (
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-faint">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                保存中…
              </span>
            )}
          </div>
          <div className="divide-y divide-hairline">
            {libraries.map((lib, idx) => (
              <div key={lib.mediaLibraryId} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-5 text-center text-xs font-mono text-ink-faint tabular-nums">{idx + 1}</span>
                  <span className={`text-sm font-medium truncate ${lib.hidden ? "line-through text-ink-faint" : ""}`}>
                    {lib.mediaLibraryName}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || savingLibs}
                    onClick={() => moveLibrary(idx, -1)}
                    aria-label={`上移 ${lib.mediaLibraryName}`}
                    className="bento-btn-ghost p-1.5"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === libraries.length - 1 || savingLibs}
                    onClick={() => moveLibrary(idx, 1)}
                    aria-label={`下移 ${lib.mediaLibraryName}`}
                    className="bento-btn-ghost p-1.5"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={savingLibs}
                    onClick={() => toggleLibrary(lib.mediaLibraryId)}
                    className={`bento-btn-ghost py-1.5 px-2.5 text-xs whitespace-nowrap shrink-0 ${lib.hidden ? "text-ink-faint" : "text-ok"}`}
                  >
                    {lib.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {lib.hidden ? "已隐藏" : "显示"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Password Verification Modal for {password} Import Apps */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={handleVerifiedImport} className="bento-card w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base">校验密码并导入 {pendingImport.appName}</h3>
              <button type="button" onClick={() => setPendingImport(null)} aria-label="关闭">
                <X className="w-4 h-4 text-ink-muted" />
              </button>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              该客户端支持携带密码一键导入（线路：{pendingImport.serverName}）。密码仅用于当前拉起客户端，不会被保存在浏览器。
            </p>
            {verifyErr && <div className="text-xs text-err">{verifyErr}</div>}
            <input
              type="password"
              autoFocus
              className="bento-input"
              placeholder="输入当前账号密码"
              value={verifyPwd}
              onChange={(e) => setVerifyPwd(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2">
              <button type="button" className="bento-btn-ghost text-xs" onClick={() => setPendingImport(null)}>
                取消
              </button>
              <button type="submit" className="bento-btn-primary text-xs" disabled={verifying}>
                {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                验证并唤起客户端
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
