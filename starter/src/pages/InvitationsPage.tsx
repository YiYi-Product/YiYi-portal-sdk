import { Check, Copy, Loader2, Plus, Users } from "lucide-react";
import { useState } from "react";
import { useInvitations } from "../hooks";

export function InvitationsPage() {
  const { settings, info, loading, creating, error, createCode } = useInvitations();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopy = async (code: string) => {
    const url = `${window.location.origin}/#/register?code=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch {
      // ignore
    }
  };

  if (loading && !info) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载邀请配额...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="w-5 h-5 text-accent" />
            邀请好友
          </h2>
          <p className="text-xs text-ink-muted">
            {settings?.enabled
              ? `新用户获赠 ${settings.accountDurationDays} 天有效期，邀请码有效 ${settings.codeExpiresInDays} 天`
              : "站点当前未开放用户邀请功能"}
          </p>
        </div>
        {settings?.enabled && (
          <button
            type="button"
            className="portal-btn"
            disabled={creating || (info?.remainingQuota ?? 0) <= 0}
            onClick={() => void createCode()}
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            生成邀请码（剩余 {info?.remainingQuota ?? 0}）
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          {error.message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="portal-card p-5 space-y-3">
          <h3 className="text-sm font-semibold">可用邀请码 ({info?.availableCodes.length ?? 0})</h3>
          <div className="space-y-2">
            {(info?.availableCodes ?? []).map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-control bg-surface-muted px-3 py-2">
                <div>
                  <div className="font-mono text-sm font-semibold">{item.code}</div>
                  {item.expiresAt && (
                    <div className="text-xs text-ink-muted">
                      到期：{new Date(item.expiresAt).toLocaleDateString()}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="portal-btn-secondary text-xs py-1 px-2.5"
                  onClick={() => void handleCopy(item.code)}
                >
                  {copiedCode === item.code ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                  复制链接
                </button>
              </div>
            ))}
            {(info?.availableCodes.length ?? 0) === 0 && (
              <p className="text-xs text-ink-muted">暂无未使用的邀请码。</p>
            )}
          </div>
        </div>

        <div className="portal-card p-5 space-y-3">
          <h3 className="text-sm font-semibold">已邀请成员 ({info?.successfulInviteCount ?? 0})</h3>
          <div className="divide-y divide-border">
            {(info?.recentInvites ?? []).map((inv) => (
              <div key={inv.userId} className="py-2 flex items-center justify-between text-sm">
                <span>{inv.username}</span>
                <span className="text-xs text-ink-muted">{new Date(inv.createdAt).toLocaleDateString()}</span>
              </div>
            ))}
            {(info?.recentInvites.length ?? 0) === 0 && (
              <p className="text-xs text-ink-muted">暂无成功邀请记录。</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
