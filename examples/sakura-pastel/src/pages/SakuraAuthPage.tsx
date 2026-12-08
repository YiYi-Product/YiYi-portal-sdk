import type { PortalBootstrap } from "@yiyi/portal-sdk";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { SakuraBackdrop, SakuraBlossomIcon } from "../components/SakuraBackdrop";
import { GoogleSignInButton, TelegramLoginWidget } from "../components/SocialAuthButtons";
import {
  getTimeGreeting,
  useDeepLinks,
  useLoginFlow,
  usePasswordResetFlow,
  usePortalClient,
  useRegisterFlow,
  useTrendingPosters,
} from "../hooks";
import { IS_MOCK_MODE, resolveAdminConsoleUrl } from "../sdk/client";

const POSTER_GRADIENTS = [
  "from-pink-300 via-rose-200 to-amber-100",
  "from-violet-300 via-purple-200 to-pink-100",
  "from-sky-300 via-indigo-200 to-violet-100",
  "from-rose-300 via-fuchsia-200 to-indigo-100",
  "from-amber-200 via-pink-200 to-purple-200",
  "from-teal-200 via-sky-200 to-indigo-200",
];

export function SakuraAuthPage({
  bootstrap,
  route,
  onRouteChange,
  onAuthenticated,
}: {
  bootstrap: PortalBootstrap | null;
  route: "login" | "register" | "forgot-password";
  onRouteChange: (route: "login" | "register" | "forgot-password") => void;
  onAuthenticated: () => void;
}) {
  const client = usePortalClient();
  const posters = useTrendingPosters(6);
  const { greeting, sub } = getTimeGreeting();
  const siteName = bootstrap?.branding.systemName || "Sakura Cinema";
  const logoUrl = bootstrap?.branding.logoUrl ? client.resolveUrl(bootstrap.branding.logoUrl) : null;
  const adminConsoleUrl = resolveAdminConsoleUrl(client);

  const setupIncomplete = Boolean(bootstrap && !bootstrap.setup.initialized);
  const licenseRestricted = Boolean(bootstrap && !bootstrap.license.valid);

  return (
    <div className="min-h-screen relative flex flex-col items-center justify-center px-4 py-10">
      <SakuraBackdrop />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Cheerful Floating Card */}
        <div className="sakura-card p-7 sm:p-8 space-y-6">
          <div className="text-center space-y-2.5">
            {logoUrl ? (
              <img src={logoUrl} alt={siteName} className="h-12 mx-auto object-contain rounded-2xl" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-sakura-500 to-wisteria-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-pink-300/50">
                <SakuraBlossomIcon className="w-8 h-8" />
              </div>
            )}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sakura-100/80 px-3 py-0.5 text-xs font-semibold text-sakura-600">
              <Sparkles className="w-3 h-3" />
              {greeting} · {siteName}
            </div>
            <p className="text-xs text-ink-muted">
              {IS_MOCK_MODE ? "离线 Mock 模式（测试账号: demo / tg2fa / mfa / admin）" : sub}
            </p>
          </div>

          {setupIncomplete && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-800 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                站点尚未初始化
              </div>
              <a href={`${adminConsoleUrl}#/setup`} className="inline-flex items-center gap-1 font-semibold underline">
                前往官方后台初始化
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {licenseRestricted && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-800">
              站点授权受限（{bootstrap?.license.state}）：{bootstrap?.license.message || "请联系站点管理员"}
            </div>
          )}

          {route === "login" && (
            <SakuraLoginForm
              bootstrap={bootstrap}
              adminConsoleUrl={adminConsoleUrl}
              onNavigate={onRouteChange}
              onSuccess={onAuthenticated}
            />
          )}
          {route === "register" && (
            <SakuraRegisterForm
              bootstrap={bootstrap}
              onBack={() => onRouteChange("login")}
              onSuccess={onAuthenticated}
            />
          )}
          {route === "forgot-password" && <SakuraForgotForm onBack={() => onRouteChange("login")} />}
        </div>

        {/* Mini Trending Poster Cards Strip underneath */}
        {posters.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1 text-xs font-semibold text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sakura-500" />
                近期热门番剧与影单
              </span>
              <span className="text-[11px] text-ink-soft">登录后畅看全部片库</span>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-2">
              {posters.slice(0, 6).map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="shrink-0 w-24 rounded-2xl overflow-hidden bg-white/85 border border-pink-100 shadow-sm"
                >
                  {item.posterUrl ? (
                    <img src={item.posterUrl} alt={item.title} className="w-24 h-32 object-cover" loading="lazy" />
                  ) : (
                    <div
                      className={`w-24 h-32 bg-gradient-to-br ${POSTER_GRADIENTS[idx % POSTER_GRADIENTS.length]} p-2 flex flex-col justify-between`}
                    >
                      <span className="self-end inline-flex items-center gap-0.5 rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-600">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        {item.voteAverage ? item.voteAverage.toFixed(1) : "HOT"}
                      </span>
                      <span className="text-[11px] font-bold text-ink line-clamp-2 leading-tight">
                        {item.title}
                      </span>
                    </div>
                  )}
                  <div className="px-2 py-1.5">
                    <div className="text-[11px] font-semibold text-ink truncate">{item.title}</div>
                    <div className="text-[10px] text-ink-soft">{item.releaseYear || item.mediaType}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function SakuraLoginForm({
  bootstrap,
  adminConsoleUrl,
  onNavigate,
  onSuccess,
}: {
  bootstrap: PortalBootstrap | null;
  adminConsoleUrl: string;
  onNavigate: (route: "register" | "forgot-password") => void;
  onSuccess: () => void;
}) {
  const client = usePortalClient();
  const login = useLoginFlow(() => onSuccess());
  const [mode, setMode] = useState<"password" | "tg">("password");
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

  const handlePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    await login.loginWithPassword(username.trim(), password);
  };

  return (
    <div className="space-y-4">
      {login.error && login.error.isAdminMustUseOfficialConsole ? (
        <div role="alert" className="rounded-2xl bg-gradient-to-r from-sakura-50 to-wisteria-50 border border-pink-200 p-4 space-y-2.5 text-center">
          <p className="text-xs font-bold text-sakura-600">{login.error.message}</p>
          <a href={adminConsoleUrl} className="sakura-btn w-full text-xs">
            前往官方管理后台 /admin/
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      ) : login.error ? (
        <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-600 space-y-1">
          <p>{login.error.message}</p>
          {login.error.botUrl && (
            <a href={login.error.botUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold underline">
              打开 Telegram Bot (@{login.error.botUsername || "Bot"})
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      ) : null}

      {login.stage === "pending_approval" && (
        <div className="text-center space-y-3 py-2">
          <Smartphone className="w-9 h-9 mx-auto text-sakura-500" />
          <h3 className="font-bold text-base">等待 Telegram 点头确认~</h3>
          <p className="text-xs text-ink-muted">{login.approval?.message || "请在 Bot 消息中点击「允许登录」。"}</p>
          <div className="inline-flex items-center gap-1.5 text-xs text-wisteria-600">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            自动等待中…
          </div>
          <div className="flex justify-center gap-2 pt-1">
            <button type="button" className="sakura-btn-soft text-xs" onClick={() => void login.resendApproval()}>
              重新发送
            </button>
            <button type="button" className="sakura-btn-soft text-xs" onClick={login.reset}>
              返回
            </button>
          </div>
        </div>
      )}

      {login.stage === "mfa_required" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (mfaCode.trim()) void login.submitMfa(mfaCode.trim());
          }}
          className="space-y-3.5"
        >
          <div className="flex items-center gap-2 text-wisteria-600 font-bold text-sm">
            <ShieldCheck className="w-4 h-4" />
            两步验证（{login.mfaChallenge?.mfaRequired}）
          </div>
          <p className="text-xs text-ink-muted">{login.mfaChallenge?.message || "请输入 6 位动态验证码或恢复码。"}</p>
          <input
            className="sakura-input text-center font-mono tracking-[0.25em]"
            placeholder="000000"
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value)}
            required
          />
          <div className="flex gap-2">
            <button type="submit" className="sakura-btn flex-1" disabled={login.submitting}>
              {login.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              验证并进入
            </button>
            <button type="button" className="sakura-btn-soft" onClick={login.reset}>
              取消
            </button>
          </div>
        </form>
      )}

      {login.stage === "idle" && (
        <div className="space-y-4">
          {bootstrap?.auth.telegram.enabled && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-sakura-50 border border-pink-100 text-xs">
              <button
                type="button"
                className={`py-1.5 rounded-full font-semibold transition ${
                  mode === "password" ? "bg-white text-sakura-600 shadow-sm" : "text-ink-muted"
                }`}
                onClick={() => setMode("password")}
              >
                账号密码
              </button>
              <button
                type="button"
                className={`py-1.5 rounded-full font-semibold transition ${
                  mode === "tg" ? "bg-white text-wisteria-600 shadow-sm" : "text-ink-muted"
                }`}
                onClick={() => setMode("tg")}
              >
                TG 免密登录
              </button>
            </div>
          )}

          {mode === "password" ? (
            <form onSubmit={handlePassword} className="space-y-3.5">
              <input
                type="text"
                autoComplete="username"
                className="sakura-input"
                placeholder="你的用户名"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
              <div className="space-y-1">
                <input
                  type="password"
                  autoComplete="current-password"
                  className="sakura-input"
                  placeholder="登录密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <div className="flex justify-end">
                  <button type="button" className="text-[11px] text-wisteria-600 hover:underline" onClick={() => onNavigate("forgot-password")}>
                    忘记密码了？
                  </button>
                </div>
              </div>
              <button type="submit" className="sakura-btn w-full" disabled={login.submitting}>
                {login.submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                登录追番小屋
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (tgId.trim()) void login.startTelegramLogin(tgId.trim());
              }}
              className="space-y-3.5"
            >
              <input
                inputMode="numeric"
                className="sakura-input font-mono"
                placeholder="输入 Telegram 数字 ID"
                value={tgId}
                onChange={(e) => setTgId(e.target.value)}
                required
              />
              <button type="submit" className="sakura-btn w-full" disabled={login.submitting}>
                <KeyRound className="w-4 h-4" />
                发送 Bot 确认消息
              </button>
            </form>
          )}

          {(bootstrap?.auth.google.enabled || (bootstrap?.auth.telegram.enabled && !IS_MOCK_MODE)) && (
            <div className="space-y-2.5 pt-3 border-t border-pink-100">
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
            </div>
          )}

          <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
            {bootstrap?.auth.registration.enabled ? (
              <button type="button" className="font-semibold text-sakura-600 hover:underline" onClick={() => onNavigate("register")}>
                加入社区 / 邀请码注册
              </button>
            ) : (
              <span />
            )}
            <a href={adminConsoleUrl} className="text-ink-soft hover:text-ink transition">
              管理后台 →
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

function SakuraRegisterForm({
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
      const ok = await reg.startEmail({ username: username.trim(), email: email.trim(), password, registrationCode: code.trim() || undefined });
      if (ok !== null) setStep("verify");
    } else if (mode === "telegram") {
      const ok = await reg.startTelegram({ telegramId: telegramId.trim(), username: username.trim(), registrationCode: code.trim() || undefined });
      if (ok?.sent) setStep("verify");
    } else {
      await reg.activateExisting({ username: username.trim(), password, registrationCode: code.trim() });
    }
  };

  return (
    <div className="space-y-4">
      <button type="button" className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-sakura-600" onClick={onBack}>
        <ArrowLeft className="w-3.5 h-3.5" />
        返回登录
      </button>

      <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-sakura-50 border border-pink-100 text-xs">
        {([["email", "邮箱注册"], ["telegram", "TG 注册"], ["activate", "续期激活"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`py-1.5 rounded-full font-semibold transition ${mode === id ? "bg-white text-sakura-600 shadow-sm" : "text-ink-muted"}`}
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

      {reg.error && <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-600">{reg.error.message}</div>}

      {step === "form" ? (
        <form onSubmit={handleStart} className="space-y-3">
          <input className="sakura-input" placeholder="起一个可爱的用户名" value={username} onChange={(e) => setUsername(e.target.value)} required />
          {mode === "email" && <input type="email" className="sakura-input" placeholder="邮箱地址" value={email} onChange={(e) => setEmail(e.target.value)} required />}
          {mode === "telegram" && <input inputMode="numeric" className="sakura-input font-mono" placeholder="Telegram 数字 ID" value={telegramId} onChange={(e) => setTelegramId(e.target.value)} required />}
          <input type="password" className="sakura-input" placeholder={mode === "telegram" ? "密码（可选）" : "密码（至少 6 位）"} value={password} onChange={(e) => setPassword(e.target.value)} required={mode !== "telegram"} />
          {(regCfg?.requireCode || mode === "activate" || code) && (
            <input className="sakura-input font-mono" placeholder="邀请码 / 注册码" value={code} onChange={(e) => setCode(e.target.value)} required={Boolean(regCfg?.requireCode || mode === "activate")} />
          )}
          <button type="submit" className="sakura-btn w-full" disabled={reg.submitting}>
            {reg.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === "activate" ? "立即激活" : "发送验证码"}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === "email") void reg.verifyEmail({ email: email.trim(), verifyCode: verifyCode.trim() });
            else void reg.verifyTelegram({ telegramId: telegramId.trim(), username: username.trim(), code: verifyCode.trim(), password: password || undefined, registrationCode: code.trim() || undefined });
          }}
          className="space-y-3.5"
        >
          <input className="sakura-input text-center font-mono tracking-[0.25em]" placeholder="6 位验证码" value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} required />
          <div className="flex gap-2">
            <button type="submit" className="sakura-btn flex-1" disabled={reg.submitting}>完成注册</button>
            <button type="button" className="sakura-btn-soft" onClick={() => setStep("form")}>返回</button>
          </div>
        </form>
      )}
    </div>
  );
}

function SakuraForgotForm({ onBack }: { onBack: () => void }) {
  const flow = usePasswordResetFlow();
  const [usernameInput, setUsernameInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [newPassword, setNewPassword] = useState("");

  return (
    <div className="space-y-4">
      <button type="button" className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-sakura-600" onClick={onBack}>
        <ArrowLeft className="w-3.5 h-3.5" />
        返回登录
      </button>

      {flow.error && <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-600">{flow.error.message}</div>}

      {flow.stage === "username" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (usernameInput.trim()) void flow.requestMethods(usernameInput.trim());
          }}
          className="space-y-3"
        >
          <input className="sakura-input" placeholder="输入你的用户名" value={usernameInput} onChange={(e) => setUsernameInput(e.target.value)} required />
          <button type="submit" className="sakura-btn w-full" disabled={flow.submitting}>下一步</button>
        </form>
      )}

      {flow.stage === "method" && (
        <div className="space-y-2">
          {flow.methods.map((method) => (
            <button key={method} type="button" className="sakura-btn-soft w-full justify-between" onClick={() => void flow.sendCode(method)}>
              <span>{method === "email" ? "通过邮箱接收验证码" : "通过 Telegram Bot 接收验证码"}</span>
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
          className="space-y-3"
        >
          <input className="sakura-input text-center font-mono tracking-[0.25em]" placeholder="6 位验证码" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} required />
          <button type="submit" className="sakura-btn w-full" disabled={flow.submitting}>验证</button>
        </form>
      )}

      {flow.stage === "reset" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newPassword) void flow.completeReset(newPassword);
          }}
          className="space-y-3"
        >
          <input type="password" minLength={6} className="sakura-input" placeholder="设置新密码（至少 6 位）" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          <button type="submit" className="sakura-btn w-full" disabled={flow.submitting}>重置密码</button>
        </form>
      )}

      {flow.stage === "done" && (
        <div className="text-center space-y-3 py-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <p className="text-sm font-semibold">密码已经重置好啦！</p>
          <button type="button" className="sakura-btn w-full" onClick={onBack}>立刻登录</button>
        </div>
      )}
    </div>
  );
}
