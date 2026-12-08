import { Loader2, LogOut, MonitorPlay, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import { useState } from "react";
import { useAccountSecurity } from "@yiyi/portal-sdk/react";

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString("zh-CN", { hour12: false });
}

export function SessionsPage() {
  const { sessions, loading, busy, error, reload, revokeSession, revokeOtherSessions } = useAccountSecurity();
  const [message, setMessage] = useState<string | null>(null);

  const otherSessionsCount = sessions.filter((s) => !s.current).length;

  const handleRevokeOne = async (id: number, label: string) => {
    setMessage(null);
    const ok = await revokeSession(id);
    if (ok) setMessage(`已下线设备「${label}」。`);
  };

  const handleRevokeOthers = async () => {
    setMessage(null);
    const res = await revokeOtherSessions();
    if (res) setMessage(`已下线 ${res.revokedCount} 台其他设备。`);
  };

  if (loading && sessions.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载活跃登录设备...
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="native-sessions-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-accent" />
            活跃登录设备
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            查看当前账号在网页端与各 Emby 播放客户端上的在线会话，可随时踢出异常终端。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="portal-btn-secondary text-xs"
            onClick={() => void reload()}
            disabled={loading || busy}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            刷新列表
          </button>
          {otherSessionsCount > 0 && (
            <button
              type="button"
              className="portal-btn-secondary text-xs border-danger/40 text-danger"
              disabled={busy}
              onClick={() => void handleRevokeOthers()}
            >
              <LogOut className="w-3.5 h-3.5" />
              踢出全部其他设备 ({otherSessionsCount})
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className="rounded-control border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-control border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error.message}
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="portal-card p-8 text-center text-sm text-ink-muted">暂无活跃登录设备记录。</div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => {
            const label = [session.clientName, session.deviceName].filter(Boolean).join(" · ") || `设备 #${session.id}`;
            return (
              <div
                key={session.id}
                className="portal-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm truncate">{label}</span>
                    {session.current && (
                      <span className="rounded-full bg-accent/15 text-accent px-2 py-0.5 text-[11px] font-medium">
                        当前会话
                      </span>
                    )}
                    {session.streaming && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/15 text-success px-2 py-0.5 text-[11px] font-medium">
                        <MonitorPlay className="w-3 h-3" />
                        正在播放
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-ink-muted flex flex-wrap gap-x-4 gap-y-1">
                    <span>IP：{session.remoteEndPoint || "未知"}</span>
                    <span>登录时间：{formatDateTime(session.createdAt)}</span>
                    <span>最近活跃：{formatDateTime(session.lastActivityAt)}</span>
                  </div>
                </div>

                <div className="shrink-0">
                  {session.current ? (
                    <span className="text-xs text-ink-muted">本机使用中</span>
                  ) : (
                    <button
                      type="button"
                      className="portal-btn-secondary text-xs border-danger/40 text-danger"
                      disabled={busy}
                      onClick={() => void handleRevokeOne(session.id, label)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      下线
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
