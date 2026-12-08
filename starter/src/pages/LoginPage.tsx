import type { PortalBootstrap } from "@yiyi/portal-sdk";
import { ArrowRight, ExternalLink, KeyRound, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { GoogleSignInButton } from "../components/GoogleSignInButton";
import { TelegramLoginWidget } from "../components/TelegramLoginWidget";
import { useLoginFlow, usePortalClient, useTrendingPosters } from "../hooks";
import { IS_MOCK_MODE } from "../sdk/client";

export interface LoginPageProps {
  bootstrap: PortalBootstrap | null;
  onNavigate: (route: "register" | "forgot-password") => void;
  onSuccess: () => void;
}

export function LoginPage({ bootstrap, onNavigate, onSuccess }: LoginPageProps) {
  const client = usePortalClient();
  const posters = useTrendingPosters(12);
  const login = useLoginFlow(() => onSuccess());

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [tgId, setTgId] = useState("");
  const [showTgIdForm, setShowTgIdForm] = useState(false);

  // Automatic Telegram Mini App authentication when opened inside Telegram WebApp
  useEffect(() => {
    const tgWin = window as unknown as {
      Telegram?: { WebApp?: { initData?: string; ready?: () => void; expand?: () => void } };
    };
    const webApp = tgWin.Telegram?.WebApp;
    if (!webApp) return;
    webApp.ready?.();
    webApp.expand?.();
    if (webApp.initData && !client.getToken()) {
      void login.loginWithTelegramMiniApp(webApp.initData);
    }
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const siteName = bootstrap?.branding.systemName || "YiYi Media";
  const logoUrl = bootstrap?.branding.logoUrl ? client.resolveUrl(bootstrap.branding.logoUrl) : null;
  const adminConsoleUrl = client.baseUrl ? `${client.baseUrl}/admin/` : "/admin/";

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    await login.loginWithPassword(username.trim(), password);
  };

  const handleMfaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!mfaCode.trim()) return;
    await login.submitMfa(mfaCode.trim());
  };

  const handleTgIdSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!tgId.trim()) return;
    await login.startTelegramLogin(tgId.trim());
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle trending poster backdrop */}
      {posters.some((p) => p.posterUrl) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid grid-cols-4 sm:grid-cols-6 gap-2 opacity-15 blur-[2px] scale-105"
        >
          {posters
            .filter((p) => p.posterUrl)
            .slice(0, 12)
            .map((p, idx) => (
              <img
                key={`${p.title}-${idx}`}
                src={p.posterUrl}
                alt=""
                className="w-full h-full object-cover rounded-lg"
                loading="lazy"
              />
            ))}
        </div>
      )}

      <div className="relative z-10 w-full max-w-md portal-card p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          {logoUrl ? (
            <img src={logoUrl} alt={siteName} className="h-12 mx-auto object-contain" />
          ) : (
            <div className="w-12 h-12 rounded-2xl bg-accent/15 text-accent flex items-center justify-center mx-auto font-bold text-xl">
              {siteName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <h1 className="text-2xl font-bold tracking-tight">{siteName}</h1>
          <p className="text-sm text-ink-muted">
            {IS_MOCK_MODE
              ? "离线 Mock 模式（测试账号: demo / tg2fa / mfa / admin，密码任意）"
              : "登录用户门户，查看线路、签到续期与观影记录"}
          </p>
        </div>

        {/* License restricted notice */}
        {bootstrap && !bootstrap.license.valid && (
          <div className="rounded-control border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            站点授权受限（{bootstrap.license.state}）：{bootstrap.license.message || "请联系站点管理员"}
          </div>
        )}

        {/* Error banner (with explicit /admin/ escape hatch for ADMIN_USE_OFFICIAL_CONSOLE) */}
        {login.error && (
          <div
            role="alert"
            className="rounded-control border border-danger/40 bg-danger/10 p-3.5 text-sm text-danger space-y-2"
          >
            <p>{login.error.message}</p>
            {login.error.isAdminMustUseOfficialConsole && (
              <a
                href={adminConsoleUrl}
                className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-2 text-ink"
              >
                前往官方管理后台 /admin/
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {login.error.botUrl && (
              <a
                href={login.error.botUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-2 text-accent"
              >
                打开 Telegram Bot (@{login.error.botUsername || "Bot"})
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Stage 2: Telegram 2FA approval waiting */}
        {login.stage === "pending_approval" && (
          <div className="space-y-4 text-center py-2" data-testid="login-pending-approval">
            <Smartphone className="w-10 h-10 mx-auto text-accent" />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">等待 Telegram 登录确认</h2>
              <p className="text-sm text-ink-muted">
                {login.approval?.message || "请打开 Telegram 机器人消息并点击「允许登录」。"}
              </p>
              {login.approvalStatus && (
                <p className="text-xs text-ink-muted">当前状态：{login.approvalStatus.status}</p>
              )}
            </div>
            <div className="flex items-center justify-center gap-2 text-xs text-ink-muted">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              正在自动轮询确认结果…
            </div>
            <div className="flex gap-2 justify-center">
              <button
                type="button"
                className="portal-btn-secondary"
                onClick={() => void login.resendApproval()}
              >
                重新发送确认
              </button>
              <button type="button" className="portal-btn-secondary" onClick={login.reset}>
                返回登录
              </button>
            </div>
          </div>
        )}

        {/* Stage 3: TOTP / Recovery MFA challenge */}
        {login.stage === "mfa_required" && (
          <form onSubmit={handleMfaSubmit} className="space-y-4" data-testid="login-mfa-form">
            <div className="flex items-center gap-2 text-accent">
              <ShieldCheck className="w-5 h-5" />
              <h2 className="font-semibold">两步验证（{login.mfaChallenge?.mfaRequired}）</h2>
            </div>
            <p className="text-xs text-ink-muted">
              {login.mfaChallenge?.message || "请输入验证器中的 6 位动态码或 10 位恢复码。"}
            </p>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="portal-input tracking-widest text-center text-base"
              placeholder="6 位验证码 / 恢复码"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              required
            />
            <div className="flex gap-2">
              <button type="submit" className="portal-btn flex-1" disabled={login.submitting}>
                {login.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                验证并登录
              </button>
              <button type="button" className="portal-btn-secondary" onClick={login.reset}>
                取消
              </button>
            </div>
          </form>
        )}

        {/* Stage 1: Primary credentials & social login */}
        {login.stage === "idle" && (
          <div className="space-y-5">
            {!showTgIdForm ? (
              <form onSubmit={handlePasswordSubmit} className="space-y-4" data-testid="login-password-form">
                <div className="space-y-1.5">
                  <label htmlFor="login-username" className="text-xs font-medium text-ink-muted">
                    用户名
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    className="portal-input"
                    placeholder="输入用户名"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="text-xs font-medium text-ink-muted">
                      密码
                    </label>
                    <button
                      type="button"
                      className="text-xs text-accent hover:underline"
                      onClick={() => onNavigate("forgot-password")}
                    >
                      忘记密码？
                    </button>
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    className="portal-input"
                    placeholder="输入密码"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="portal-btn w-full" disabled={login.submitting}>
                  {login.submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  登录门户
                </button>
              </form>
            ) : (
              <form onSubmit={handleTgIdSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="tg-id-input" className="text-xs font-medium text-ink-muted">
                    Telegram 数字 ID（免密登录）
                  </label>
                  <input
                    id="tg-id-input"
                    type="text"
                    inputMode="numeric"
                    className="portal-input"
                    placeholder="例如 123456789"
                    value={tgId}
                    onChange={(e) => setTgId(e.target.value)}
                    required
                  />
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="portal-btn flex-1" disabled={login.submitting}>
                    发送 Bot 确认
                  </button>
                  <button
                    type="button"
                    className="portal-btn-secondary"
                    onClick={() => setShowTgIdForm(false)}
                  >
                    密码登录
                  </button>
                </div>
              </form>
            )}

            {/* Social login options */}
            {(bootstrap?.auth.google.enabled || bootstrap?.auth.telegram.enabled) && (
              <div className="space-y-3 pt-2 border-t border-border">
                {bootstrap.auth.google.enabled && bootstrap.auth.google.clientId && (
                  <GoogleSignInButton
                    clientId={bootstrap.auth.google.clientId}
                    onCredential={(credential) => void login.loginWithGoogle({ credential })}
                  />
                )}
                {bootstrap.auth.telegram.enabled && bootstrap.auth.telegram.botUsername && !IS_MOCK_MODE && (
                  <TelegramLoginWidget
                    botUsername={bootstrap.auth.telegram.botUsername}
                    onAuth={(payload) => void login.loginWithTelegramWidget(payload)}
                  />
                )}
                {bootstrap.auth.telegram.enabled && !showTgIdForm && (
                  <button
                    type="button"
                    className="portal-btn-secondary w-full text-xs"
                    onClick={() => setShowTgIdForm(true)}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    使用 Telegram ID 免密确认登录
                  </button>
                )}
              </div>
            )}

            {/* Footer links */}
            <div className="flex items-center justify-between pt-2 text-xs text-ink-muted">
              {bootstrap?.auth.registration.enabled ? (
                <button
                  type="button"
                  className="text-accent hover:underline"
                  onClick={() => onNavigate("register")}
                >
                  注册新账号 / 激活账号
                </button>
              ) : (
                <span />
              )}
              <a href={adminConsoleUrl} className="hover:text-ink transition-colors">
                管理员入口 →
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
