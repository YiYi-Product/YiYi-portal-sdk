import { CheckCircle2, Loader2, RefreshCw, Shield, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAccountSecurity } from "@yiyi/portal-sdk/react";

export interface SecurityPageProps {
  onGoAccount?: () => void;
}

const SITE_MODE_LABELS: Record<string, string> = {
  OFF: "站点未启用 TG 二次验证",
  OPTIONAL: "用户自主开关",
  REQUIRED: "站点强制要求开启",
};

const STATE_LABELS: Record<string, string> = {
  INHERIT: "跟随站点策略",
  USER_ON: "已由本人开启",
  FORCED_ON: "管理员强制开启",
  FORCED_OFF: "管理员强制关闭",
};

export function SecurityPage({ onGoAccount }: SecurityPageProps) {
  const {
    profile,
    security,
    loading,
    busy,
    error,
    reload,
    enableTg2fa,
    requestDisableTg2fa,
    requestTelegramRebind,
  } = useAccountSecurity();

  const [password, setPassword] = useState("");
  const [rebindPassword, setRebindPassword] = useState("");
  const [rebindTgId, setRebindTgId] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleEnable = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setLocalError(null);
    const res = await enableTg2fa(password.trim() ? { password: password.trim() } : {});
    if (res) {
      setPassword("");
      setFeedback("Telegram 两步登录保护已开启。下次登录将需通过 Telegram Bot 确认。");
    }
  };

  const handleRequestDisable = async () => {
    setFeedback(null);
    setLocalError(null);
    const res = await requestDisableTg2fa(password.trim() ? { password: password.trim() } : undefined);
    if (res) {
      setPassword("");
      setFeedback(res.message || "已向绑定的 Telegram 发送关闭确认消息，请在 Bot 中点击确认。");
    }
  };

  const handleRebind = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setLocalError(null);
    if (!rebindPassword.trim() || !rebindTgId.trim()) {
      setLocalError("请填写当前密码与新的 Telegram 数字 ID");
      return;
    }
    const res = await requestTelegramRebind(rebindPassword.trim(), rebindTgId.trim());
    if (res) {
      setRebindPassword("");
      setRebindTgId("");
      setFeedback(res.message || "换绑确认已发送到原 Telegram，请按提示完成确认。");
    }
  };

  if (loading && !security) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载账号安全状态...
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="native-security-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Shield className="w-5 h-5 text-accent" />
            安全中心
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            管理 Telegram 两步登录保护与绑定安全策略（仅门户作用域，不涉及管理后台 MFA）。
          </p>
        </div>
        <button type="button" className="portal-btn-secondary text-xs" onClick={() => void reload()} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          刷新状态
        </button>
      </div>

      {feedback && (
        <div className="rounded-control border border-success/40 bg-success/10 px-4 py-3 text-sm text-success flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {(error || localError) && (
        <div className="rounded-control border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {localError ?? error?.message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="portal-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold flex items-center gap-2">
              {security?.effectiveTg2fa ? (
                <ShieldCheck className="w-4 h-4 text-success" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-warning" />
              )}
              Telegram 两步登录保护
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                security?.effectiveTg2fa
                  ? "bg-success/15 text-success"
                  : "bg-surface-muted text-ink-muted"
              }`}
            >
              {security?.effectiveTg2fa ? "保护已生效" : "未开启"}
            </span>
          </div>

          <dl className="text-sm space-y-2">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">站点策略</dt>
              <dd>{SITE_MODE_LABELS[security?.siteMode ?? "OFF"] ?? security?.siteMode}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">当前状态</dt>
              <dd>{STATE_LABELS[security?.tg2faState ?? "INHERIT"] ?? security?.tg2faState}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Telegram 绑定</dt>
              <dd className={security?.telegramBound ? "text-success" : "text-warning"}>
                {security?.telegramBound ? "已绑定" : "未绑定"}
              </dd>
            </div>
            {security?.reason && (
              <div className="rounded-control bg-surface-muted px-3 py-2 text-xs text-ink-muted">
                {security.reason}
              </div>
            )}
          </dl>

          {!security?.telegramBound ? (
            <div className="rounded-control border border-warning/30 bg-warning/10 p-3 text-xs space-y-2">
              <p className="text-warning">请先绑定 Telegram 账号，才能启用两步登录确认。</p>
              {onGoAccount && (
                <button type="button" className="portal-btn-secondary text-xs" onClick={onGoAccount}>
                  前往账号设置绑定 Telegram
                </button>
              )}
            </div>
          ) : security?.canToggle ? (
            <form onSubmit={handleEnable} className="space-y-3 pt-1">
              {profile?.hasPassword && (
                <input
                  type="password"
                  className="portal-input"
                  placeholder="输入当前登录密码以验证身份（如需要）"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              )}
              <div className="flex flex-wrap gap-2">
                {!security.effectiveTg2fa ? (
                  <button type="submit" className="portal-btn text-xs" disabled={busy}>
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    开启 Telegram 两步验证
                  </button>
                ) : (
                  <button
                    type="button"
                    className="portal-btn-secondary text-xs border-danger/40 text-danger"
                    disabled={busy}
                    onClick={() => void handleRequestDisable()}
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    申请关闭两步验证（需 Bot 确认）
                  </button>
                )}
              </div>
            </form>
          ) : (
            <p className="text-xs text-ink-muted">当前账号的二次验证策略由站点管理员统一托管，暂不支持手动切换。</p>
          )}
        </section>

        <section className="portal-card p-5 space-y-4">
          <h2 className="font-semibold">安全换绑 Telegram</h2>
          <p className="text-xs text-ink-muted">
            当已开启 Telegram 保护且需要更换绑定的 Telegram ID 时，需验证密码并由原 Telegram 确认后生效。
          </p>
          <form onSubmit={handleRebind} className="space-y-3">
            <input
              type="password"
              className="portal-input"
              placeholder="当前账号密码"
              value={rebindPassword}
              onChange={(e) => setRebindPassword(e.target.value)}
              disabled={!security?.telegramBound || busy}
            />
            <input
              type="text"
              className="portal-input"
              placeholder="新的 Telegram 数字 ID（例如 123456789）"
              value={rebindTgId}
              onChange={(e) => setRebindTgId(e.target.value)}
              disabled={!security?.telegramBound || busy}
            />
            <button
              type="submit"
              className="portal-btn-secondary text-xs"
              disabled={!security?.telegramBound || busy}
            >
              提交安全换绑申请
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
