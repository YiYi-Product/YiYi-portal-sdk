import type { EmbyClientConfig, ImportAppList, ServerLatencyResult, UserMediaLibraryPreference } from "@yiyi/portal-sdk";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Layers,
  Loader2,
  Server,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { usePortalClient } from "../hooks";

export interface QuickConnectDrawerProps {
  open: boolean;
  onClose: () => void;
  embyConfig: EmbyClientConfig | null;
  importApps: ImportAppList | null;
  latencies: Record<string, ServerLatencyResult>;
  probing: boolean;
  onProbe: () => void;
  buildSafeImportUrl: (
    template: string | null | undefined,
    params: { serverUrl: string; serverName?: string; username?: string; password?: string },
  ) => string | null;
}

export function QuickConnectDrawer({
  open,
  onClose,
  embyConfig,
  importApps,
  latencies,
  probing,
  onProbe,
  buildSafeImportUrl,
}: QuickConnectDrawerProps) {
  const client = usePortalClient();
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [libraries, setLibraries] = useState<UserMediaLibraryPreference[]>([]);
  const [savingLibs, setSavingLibs] = useState(false);

  const [pendingImport, setPendingImport] = useState<{
    appName: string;
    template: string;
    serverUrl: string;
    serverName: string;
  } | null>(null);
  const [pwd, setPwd] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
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
  }, [client, open]);

  if (!open) return null;

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1500);
    } catch {
      // ignore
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

  const moveLibrary = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= libraries.length) return;
    const copy = [...libraries];
    const [moved] = copy.splice(idx, 1);
    if (!moved) return;
    copy.splice(target, 0, moved);
    void persistLibraries(copy);
  };

  const handleVerifiedImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingImport || !pwd) return;
    setVerifying(true);
    setVerifyErr(null);
    try {
      await client.me.verifyPassword(pwd);
      const href = buildSafeImportUrl(pendingImport.template, {
        serverUrl: pendingImport.serverUrl,
        serverName: pendingImport.serverName,
        username: embyConfig?.username,
        password: pwd,
      });
      setPwd("");
      setPendingImport(null);
      if (href) window.location.href = href;
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : "密码校验失败");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-pink-950/25 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="快速连接抽屉"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="relative h-full w-full max-w-md bg-[#fffbfd] border-l border-pink-100 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-pink-100 bg-gradient-to-r from-sakura-50 to-wisteria-50">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-sakura-500 to-wisteria-500 text-white flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">快速连接与片库</h2>
              <p className="text-[11px] text-ink-muted">
                Emby 账号：<span className="font-mono font-semibold text-sakura-600">{embyConfig?.username || "—"}</span>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="sakura-btn-soft p-2" aria-label="关闭抽屉">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Servers */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Server className="w-4 h-4 text-sakura-500" />
                可用观影线路 ({embyConfig?.servers.length ?? 0})
              </h3>
              <button type="button" className="sakura-btn-soft text-xs py-1 px-3" disabled={probing} onClick={onProbe}>
                {probing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3 text-sakura-500" />}
                一键测速
              </button>
            </div>

            {embyConfig?.playbackBlockCode && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-700">
                当前播放受限：{embyConfig.playbackBlockCode}
              </div>
            )}

            <div className="space-y-3">
              {(embyConfig?.servers ?? []).map((srv) => {
                const lat = latencies[srv.url];
                return (
                  <div key={srv.id ?? srv.url} className="rounded-2xl bg-white border border-pink-100 p-4 space-y-2.5 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-ink truncate">{srv.name}</div>
                        {srv.remark && <p className="text-[11px] text-ink-muted mt-0.5">{srv.remark}</p>}
                      </div>
                      {lat && (
                        <span
                          className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                            lat.reachable ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-600"
                          }`}
                        >
                          {lat.reachable ? `${lat.latencyMs} ms` : "不可达"}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 rounded-xl bg-sakura-50 px-3 py-2 text-xs font-mono text-ink-muted">
                      <span className="truncate flex-1">{srv.url}</span>
                      <button type="button" onClick={() => void handleCopy(srv.url)} aria-label={`复制 ${srv.name}`}>
                        {copiedUrl === srv.url ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {importApps && importApps.apps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {importApps.apps.map((app) => {
                          const needsPwd = Boolean(app.importUrlTemplate?.includes("{password}"));
                          if (needsPwd && app.importUrlTemplate) {
                            return (
                              <button
                                key={`${srv.url}-${app.id}`}
                                type="button"
                                className="sakura-btn-soft text-[11px] py-1 px-2.5"
                                onClick={() => {
                                  setPwd("");
                                  setVerifyErr(null);
                                  setPendingImport({
                                    appName: app.name,
                                    template: app.importUrlTemplate!,
                                    serverUrl: srv.url,
                                    serverName: srv.name,
                                  });
                                }}
                              >
                                <KeyRound className="w-3 h-3 text-sakura-500" />
                                导入 {app.name}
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
                            <a key={`${srv.url}-${app.id}`} href={href} className="sakura-btn-soft text-[11px] py-1 px-2.5">
                              <ExternalLink className="w-3 h-3 text-wisteria-500" />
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

            {pendingImport && (
              <form onSubmit={handleVerifiedImport} className="rounded-2xl bg-sakura-50 border border-pink-200 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-sakura-600">
                  <span>校验密码以一键导入 {pendingImport.appName}</span>
                  <button type="button" onClick={() => setPendingImport(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {verifyErr && <p className="text-xs text-rose-600">{verifyErr}</p>}
                <div className="flex gap-2">
                  <input
                    type="password"
                    autoFocus
                    className="sakura-input py-2 text-xs flex-1"
                    placeholder="输入登录密码（不保存）"
                    value={pwd}
                    onChange={(e) => setPwd(e.target.value)}
                    required
                  />
                  <button type="submit" className="sakura-btn py-2 px-4 text-xs shrink-0" disabled={verifying}>
                    {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "唤起"}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Tactile Media Library Switches */}
          {libraries.length > 0 && (
            <section className="space-y-3 pt-3 border-t border-pink-100">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-wisteria-500" />
                  我的媒体库开关与排序
                </h3>
                {savingLibs && <Loader2 className="w-3.5 h-3.5 animate-spin text-sakura-500" />}
              </div>

              <div className="space-y-2">
                {libraries.map((lib, idx) => (
                  <div
                    key={lib.mediaLibraryId}
                    className="rounded-2xl bg-white border border-pink-100 px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0 || savingLibs}
                          onClick={() => moveLibrary(idx, -1)}
                          aria-label={`上移 ${lib.mediaLibraryName}`}
                          className="text-ink-soft hover:text-sakura-600 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === libraries.length - 1 || savingLibs}
                          onClick={() => moveLibrary(idx, 1)}
                          aria-label={`下移 ${lib.mediaLibraryName}`}
                          className="text-ink-soft hover:text-sakura-600 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                      <span className={`text-xs font-semibold truncate ${lib.hidden ? "text-ink-soft line-through" : "text-ink"}`}>
                        {lib.mediaLibraryName}
                      </span>
                    </div>

                    {/* Tactile pill toggle switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!lib.hidden}
                      aria-label={`切换 ${lib.mediaLibraryName}`}
                      disabled={savingLibs}
                      onClick={() =>
                        void persistLibraries(
                          libraries.map((item) =>
                            item.mediaLibraryId === lib.mediaLibraryId ? { ...item, hidden: !item.hidden } : item,
                          ),
                        )
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        lib.hidden ? "bg-pink-100" : "bg-gradient-to-r from-sakura-500 to-wisteria-500"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          lib.hidden ? "translate-x-1" : "translate-x-6"
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
