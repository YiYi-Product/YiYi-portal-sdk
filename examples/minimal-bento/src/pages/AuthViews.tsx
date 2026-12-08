import type { PortalBootstrap } from "@yiyi/portal-sdk";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { GoogleSignInButton, TelegramLoginWidget } from "../components/SocialAuthButtons";
import {
  useDeepLinks,
  useLoginFlow,
  usePasswordResetFlow,
  usePortalClient,
  useRegisterFlow,
  type BentoThemeMode,
} from "../hooks";
import { IS_MOCK_MODE, resolveAdminConsoleUrl } from "../sdk/client";

export interface EditorialAuthProps {
  bootstrap: PortalBootstrap | null;
  route: "login" | "register" | "forgot-password";
  theme: BentoThemeMode;
  onToggleTheme: () => void;
  onRouteChange: (route: "login" | "register" | "forgot-password") => void;
  onAuthenticated: () => void;
}

export function EditorialAuthView({
  bootstrap,
  route,
  theme,
  onToggleTheme,
  onRouteChange,
  onAuthenticated,
}: EditorialAuthProps) {
  const client = usePortalClient();
  const siteName = bootstrap?.branding.systemName || "YiYi Media";
  const logoUrl = bootstrap?.branding.logoUrl ? client.resolveUrl(bootstrap.branding.logoUrl) : null;
  const adminConsoleUrl = resolveAdminConsoleUrl(client);

  const setupIncomplete = Boolean(bootstrap && !bootstrap.setup.initialized);
  const licenseRestricted = Boolean(bootstrap && !bootstrap.license.valid);

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-canvas text-ink">
      {/* Left 50%: Architectural Swiss Showcase */}
      <aside className="relative hidden lg:flex flex-col justify-between p-12 border-r border-hairline bg-panel bento-dot-grid overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {logoUrl ? (
              <img src={logoUrl} alt={siteName} className="h-9 w-9 rounded-xl object-contain" />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-accent text-white flex items-center justify-center font-bold text-base shadow-sm">
                {siteName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <span className="font-semibold tracking-tight text-base">{siteName}</span>
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full border border-hairline bg-panel px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
              licenseRestricted ? "text-warn" : "text-ok"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${licenseRestricted ? "bg-warn" : "bg-ok"}`}
            />
            {setupIncomplete ? "等待初始化" : licenseRestricted ? `授权 ${bootstrap?.license.state}` : "服务运行正常"}
          </span>
        </div>

        <div className="space-y-6 max-w-md">
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-accent">
            PERSONAL MEDIA WORKSPACE
          </p>
          <h1 className="text-4xl font-semibold tracking-tight leading-[1.15]">
            清晰、克制、即刻触达你的私人影音库。
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            查看实时线路延迟、管理 Emby 多端接入、记录观影进度、完成每日签到与配额管理，一切尽在一个安静高效的 Bento 面板。
          </p>

          <div className="grid grid-cols-3 gap-3 pt-4">
            <div className="bento-card p-3.5 space-y-1">
              <div className="text-[11px] text-ink-faint">安全隔离</div>
              <div className="text-xs font-semibold">Portal 独立作用域</div>
            </div>
            <div className="bento-card p-3.5 space-y-1">
              <div className="text-[11px] text-ink-faint">原生全栈模块</div>
              <div className="text-xs font-semibold">
                6 大影音与安全模块
              </div>
            </div>
            <div className="bento-card p-3.5 space-y-1">
              <div className="text-[11px] text-ink-faint">快捷键</div>
              <div className="text-xs font-semibold font-mono">⌘K 全局指令</div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-ink-faint">
          <span>{IS_MOCK_MODE ? "离线 Mock 演示模式" : "Powered by YiYi Portal SDK"}</span>
          <a href={adminConsoleUrl} className="inline-flex items-center gap-1 hover:text-ink transition">
            管理员控制台
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </aside>

      {/* Right 50%: Distraction-free Keyboard-first Auth Form */}
      <main className="relative flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:invisible">
            {logoUrl ? (
              <img src={logoUrl} alt={siteName} className="h-8 w-8 rounded-lg object-contain" />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-accent text-white flex items-center justify-center font-bold text-sm">
                {siteName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <span className="font-semibold text-sm">{siteName}</span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="bento-btn-ghost px-2.5 py-2 text-xs"
            aria-label="切换深浅主题"
          >
            {theme === "light" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{theme === "light" ? "深色" : "浅色"}</span>
          </button>
        </div>

        <div className="mx-auto w-full max-w-[400px] my-auto py-8 space-y-5">
          {/* License / Setup Gate */}
          {setupIncomplete && (
            <div className="bento-card p-4 border-warn/40 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-warn">
                <ShieldAlert className="w-4 h-4" />
                站点尚未完成首次初始化
              </div>
              <p className="text-xs text-ink-muted">请站点管理员先前往官方控制台完成初始化向导。</p>
              <a href={`${adminConsoleUrl}#/setup`} className="bento-btn-ghost text-xs">
                前往初始化向导
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {licenseRestricted && (
            <div className="bento-card p-4 border-warn/40 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-warn">
                <ShieldAlert className="w-4 h-4" />
                站点授权受限（{bootstrap?.license.state}）
              </div>
              <p className="text-xs text-ink-muted">{bootstrap?.license.message || "请联系站点管理员激活许可证。"}</p>
              <a href={adminConsoleUrl} className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                管理员前往处理
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {route === "login" && (
            <LoginFormSection
              bootstrap={bootstrap}
              theme={theme}
              adminConsoleUrl={adminConsoleUrl}
              onNavigate={onRouteChange}
              onSuccess={onAuthenticated}
            />
          )}
          {route === "register" && (
            <RegisterFormSection
              bootstrap={bootstrap}
              onBack={() => onRouteChange("login")}
              onSuccess={onAuthenticated}
            />
          )}
          {route === "forgot-password" && (
            <ForgotPasswordSection onBack={() => onRouteChange("login")} />
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-ink-faint max-w-[400px] mx-auto w-full">
          <span>{IS_MOCK_MODE ? "Mock: demo / tg2fa / mfa / admin" : siteName}</span>
          <a href={adminConsoleUrl} className="hover:text-ink transition">
            /admin/ 入口 →
          </a>
        </div>
      </main>
    </div>
  );
}

function LoginFormSection({
  bootstrap,
  theme,
  adminConsoleUrl,
  onNavigate,
  onSuccess,
}: {
  bootstrap: PortalBootstrap | null;
  theme: BentoThemeMode;
  adminConsoleUrl: string;
  onNavigate: (route: "register" | "forgot-password") => void;
  onSuccess: () => void;
}) {
  const client = usePortalClient();
  const login = useLoginFlow(() => onSuccess());
  const [authTab, setAuthTab] = useState<"password" | "telegram">("password");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [tgId, setTgId] = useState("");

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    await login.loginWithPassword(username.trim(), password);
  };

  const handleTgSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!tgId.trim()) return;
    await login.startTelegramLogin(tgId.trim());
  };

  const handleMfaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!mfaCode.trim()) return;
    await login.submitMfa(mfaCode.trim());
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-semibold tracking-tight">欢迎回来</h2>
        <p className="text-sm text-ink-muted">
          {IS_MOCK_MODE
            ? "输入 demo / tg2fa / mfa / admin 体验完整登录状态机"
            : "登录你的观影门户账号"}
        </p>
      </div>

      {/* Prominent Admin Escape Card */}
      {login.error && login.error.isAdminMustUseOfficialConsole ? (
        <div role="alert" className="bento-card p-4 border-accent/40 bg-accent-soft space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-accent">
            <ShieldCheck className="w-4 h-4" />
            管理员账号请使用官方后台登录
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">{login.error.message}</p>
          <a href={adminConsoleUrl} className="bento-btn-primary w-full text-xs">
            前往官方管理后台 /admin/
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      ) : login.error ? (
        <div role="alert" className="rounded-xl border border-err/30 bg-err/10 px-3.5 py-3 text-xs text-err space-y-1.5">
          <p>{login.error.message}</p>
          {login.error.botUrl && (
            <a
              href={login.error.botUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              打开 Telegram Bot (@{login.error.botUsername || "Bot"})
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      ) : null}

      {login.stage === "pending_approval" && (
        <div className="bento-card p-6 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-accent-soft text-accent flex items-center justify-center mx-auto">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold">等待 Telegram 确认</h3>
            <p className="text-xs text-ink-muted">
              {login.approval?.message || "请在 Telegram Bot 消息中点击「允许登录」。"}
            </p>
            {login.approvalStatus && (
              <p className="text-[11px] font-mono text-ink-faint">STATUS: {login.approvalStatus.status}</p>
            )}
          </div>
          <div className="inline-flex items-center gap-2 text-xs text-ink-muted">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
            自动轮询中…
          </div>
          <div className="flex gap-2 justify-center pt-1">
            <button type="button" className="bento-btn-ghost text-xs" onClick={() => void login.resendApproval()}>
              重新发送
            </button>
            <button type="button" className="bento-btn-ghost text-xs" onClick={login.reset}>
              返回登录
            </button>
          </div>
        </div>
      )}

      {login.stage === "mfa_required" && (
        <form onSubmit={handleMfaSubmit} className="bento-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-accent font-semibold text-sm">
            <ShieldCheck className="w-4 h-4" />
            两步验证（{login.mfaChallenge?.mfaRequired}）
          </div>
          <p className="text-xs text-ink-muted">
            {login.mfaChallenge?.message || "请输入验证器中的 6 位动态码或恢复码。"}
          </p>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            className="bento-input text-center font-mono text-base tracking-[0.25em]"
            placeholder="000000"
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value)}
            required
          />
          <div className="flex gap-2">
            <button type="submit" className="bento-btn-primary flex-1" disabled={login.submitting}>
              {login.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              验证并登录
            </button>
            <button type="button" className="bento-btn-ghost" onClick={login.reset}>
              取消
            </button>
          </div>
        </form>
      )}

      {login.stage === "idle" && (
        <div className="space-y-5">
          {bootstrap?.auth.telegram.enabled && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-subtle text-xs">
              <button
                type="button"
                className={`py-1.5 rounded-lg font-medium transition ${
                  authTab === "password" ? "bg-panel text-ink shadow-sm" : "text-ink-muted"
                }`}
                onClick={() => setAuthTab("password")}
              >
                密码登录
              </button>
              <button
                type="button"
                className={`py-1.5 rounded-lg font-medium transition ${
                  authTab === "telegram" ? "bg-panel text-ink shadow-sm" : "text-ink-muted"
                }`}
                onClick={() => setAuthTab("telegram")}
              >
                Telegram 免密
              </button>
            </div>
          )}

          {authTab === "password" ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="bento-user" className="block text-xs font-medium text-ink-muted">
                  用户名
                </label>
                <input
                  id="bento-user"
                  type="text"
                  autoFocus
                  autoComplete="username"
                  className="bento-input"
                  placeholder="输入用户名"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="bento-pass" className="text-xs font-medium text-ink-muted">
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
                  id="bento-pass"
                  type="password"
                  autoComplete="current-password"
                  className="bento-input"
                  placeholder="输入密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="bento-btn-primary w-full" disabled={login.submitting}>
                {login.submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                进入门户
              </button>
            </form>
          ) : (
            <form onSubmit={handleTgSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="bento-tgid" className="block text-xs font-medium text-ink-muted">
                  Telegram 数字 ID
                </label>
                <input
                  id="bento-tgid"
                  type="text"
                  inputMode="numeric"
                  className="bento-input font-mono"
                  placeholder="例如 123456789"
                  value={tgId}
                  onChange={(e) => setTgId(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="bento-btn-primary w-full" disabled={login.submitting}>
                <KeyRound className="w-4 h-4" />
                发送 Bot 登录确认
              </button>
            </form>
          )}

          {(bootstrap?.auth.google.enabled || (bootstrap?.auth.telegram.enabled && !IS_MOCK_MODE)) && (
            <div className="space-y-3 pt-4 border-t border-hairline">
              {bootstrap.auth.google.enabled && bootstrap.auth.google.clientId && (
                <GoogleSignInButton
                  clientId={bootstrap.auth.google.clientId}
                  theme={theme}
                  onCredential={(credential) => void login.loginWithGoogle({ credential })}
                />
              )}
              {bootstrap.auth.telegram.enabled && bootstrap.auth.telegram.botUsername && !IS_MOCK_MODE && (
                <TelegramLoginWidget
                  botUsername={bootstrap.auth.telegram.botUsername}
                  onAuth={(payload) => void login.loginWithTelegramWidget(payload)}
                />
              )}
            </div>
          )}

          {bootstrap?.auth.registration.enabled && (
            <p className="text-center text-xs text-ink-muted pt-1">
              还没有账号？{" "}
              <button
                type="button"
                className="font-semibold text-accent hover:underline"
                onClick={() => onNavigate("register")}
              >
                注册或激活邀请码
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function RegisterFormSection({
  bootstrap,
  onBack,
  onSuccess,
}: {
  bootstrap: PortalBootstrap | null;
  onBack: () => void;
  onSuccess: () => void;
}) {
  const deepLinks = useDeepLinks();
  const reg = useRegisterFlow(() => onSuccess());
  const [mode, setMode] = useState<"email" | "telegram" | "activate">("email");
  const [step, setStep] = useState<"form" | "verify">("form");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [telegramId, setTelegramId] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState(deepLinks.inviteCode ?? "");
  const [verifyCode, setVerifyCode] = useState("");
  const regCfg = bootstrap?.auth.registration;

  const handleStart = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === "email") {
      const ok = await reg.startEmail({
        username: username.trim(),
        email: email.trim(),
        password,
        registrationCode: code.trim() || undefined,
      });
      if (ok !== null) setStep("verify");
    } else if (mode === "telegram") {
      const ok = await reg.startTelegram({
        telegramId: telegramId.trim(),
        username: username.trim(),
        registrationCode: code.trim() || undefined,
      });
      if (ok?.sent) setStep("verify");
    } else {
      await reg.activateExisting({ username: username.trim(), password, registrationCode: code.trim() });
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === "email") {
      await reg.verifyEmail({ email: email.trim(), verifyCode: verifyCode.trim() });
    } else {
      await reg.verifyTelegram({
        telegramId: telegramId.trim(),
        username: username.trim(),
        code: verifyCode.trim(),
        password: password || undefined,
        registrationCode: code.trim() || undefined,
      });
    }
  };

  return (
    <div className="space-y-5">
      <button type="button" className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink" onClick={onBack}>
        <ArrowLeft className="w-3.5 h-3.5" />
        返回登录
      </button>
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">注册 / 激活账号</h2>
        {regCfg?.full && <p className="text-xs text-warn mt-1">当前公开名额已满，请使用邀请码或续期激活。</p>}
      </div>

      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-subtle text-xs">
        {([["email", "邮箱注册"], ["telegram", "TG 注册"], ["activate", "续期激活"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`py-1.5 rounded-lg font-medium transition ${mode === id ? "bg-panel text-ink shadow-sm" : "text-ink-muted"}`}
            onClick={() => {
              setMode(id);
              setStep("form");
              reg.clearError();
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {reg.error && (
        <div role="alert" className="rounded-xl border border-err/30 bg-err/10 px-3.5 py-2.5 text-xs text-err">
          {reg.error.message}
        </div>
      )}

      {step === "form" ? (
        <form onSubmit={handleStart} className="space-y-3.5">
          <input className="bento-input" placeholder="用户名" value={username} onChange={(e) => setUsername(e.target.value)} required />
          {mode === "email" && (
            <input type="email" className="bento-input" placeholder="邮箱地址" value={email} onChange={(e) => setEmail(e.target.value)} required />
          )}
          {mode === "telegram" && (
            <input inputMode="numeric" className="bento-input font-mono" placeholder="Telegram 数字 ID" value={telegramId} onChange={(e) => setTelegramId(e.target.value)} required />
          )}
          <input
            type="password"
            className="bento-input"
            placeholder={mode === "telegram" ? "密码（可选）" : "密码（至少 6 位）"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required={mode !== "telegram"}
          />
          {(regCfg?.requireCode || mode === "activate" || code) && (
            <input
              className="bento-input font-mono"
              placeholder="注册码 / 邀请码"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required={Boolean(regCfg?.requireCode || mode === "activate")}
            />
          )}
          <button type="submit" className="bento-btn-primary w-full" disabled={reg.submitting}>
            {reg.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === "activate" ? "立即激活账号" : "发送验证码"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="space-y-4">
          <p className="text-xs text-ink-muted">验证码已发送，请输入收到的 6 位验证码：</p>
          <input className="bento-input text-center font-mono tracking-[0.25em]" placeholder="000000" value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} required />
          <div className="flex gap-2">
            <button type="submit" className="bento-btn-primary flex-1" disabled={reg.submitting}>
              {reg.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              完成注册
            </button>
            <button type="button" className="bento-btn-ghost" onClick={() => setStep("form")}>
              上一步
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function ForgotPasswordSection({ onBack }: { onBack: () => void }) {
  const flow = usePasswordResetFlow();
  const [usernameInput, setUsernameInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [newPassword, setNewPassword] = useState("");

  return (
    <div className="space-y-5">
      <button type="button" className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink" onClick={onBack}>
        <ArrowLeft className="w-3.5 h-3.5" />
        返回登录
      </button>
      <h2 className="text-2xl font-semibold tracking-tight">找回密码</h2>

      {flow.error && (
        <div role="alert" className="rounded-xl border border-err/30 bg-err/10 px-3.5 py-2.5 text-xs text-err">
          {flow.error.message}
        </div>
      )}

      {flow.stage === "username" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (usernameInput.trim()) void flow.requestMethods(usernameInput.trim());
          }}
          className="space-y-3.5"
        >
          <input className="bento-input" placeholder="输入用户名" value={usernameInput} onChange={(e) => setUsernameInput(e.target.value)} required />
          <button type="submit" className="bento-btn-primary w-full" disabled={flow.submitting}>
            {flow.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            继续
          </button>
        </form>
      )}

      {flow.stage === "method" && (
        <div className="space-y-2.5">
          <p className="text-xs text-ink-muted">选择接收验证码的通道：</p>
          {flow.methods.map((method) => (
            <button
              key={method}
              type="button"
              className="bento-btn-ghost w-full justify-between"
              disabled={flow.submitting}
              onClick={() => void flow.sendCode(method)}
            >
              <span>{method === "email" ? "绑定邮箱验证" : "Telegram Bot 验证"}</span>
              <span>→</span>
            </button>
          ))}
        </div>
      )}

      {flow.stage === "verify" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (codeInput.trim()) void flow.verifyCode(codeInput.trim());
          }}
          className="space-y-3.5"
        >
          <input className="bento-input text-center font-mono tracking-[0.25em]" placeholder="6 位验证码" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} required />
          <button type="submit" className="bento-btn-primary w-full" disabled={flow.submitting}>
            验证
          </button>
        </form>
      )}

      {flow.stage === "reset" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newPassword) void flow.completeReset(newPassword);
          }}
          className="space-y-3.5"
        >
          <input type="password" minLength={6} className="bento-input" placeholder="设置新密码（至少 6 位）" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          <button type="submit" className="bento-btn-primary w-full" disabled={flow.submitting}>
            确认重置
          </button>
        </form>
      )}

      {flow.stage === "done" && (
        <div className="bento-card p-6 text-center space-y-3">
          <CheckCircle2 className="w-9 h-9 text-ok mx-auto" />
          <p className="text-sm font-medium">密码已重置，请重新登录。</p>
          <button type="button" className="bento-btn-primary w-full" onClick={onBack}>
            返回登录
          </button>
        </div>
      )}
    </div>
  );
}
