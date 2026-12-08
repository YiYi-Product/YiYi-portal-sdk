import { parseDeepLink, type PortalBootstrap, type TrendingPosterItem } from "@yiyi/portal-sdk";
import {
  useLoginFlow,
  usePasswordResetFlow,
  usePortalClient,
  useRegisterFlow,
} from "@yiyi/portal-sdk/react";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Film,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { GoogleSignInButton, TelegramLoginWidget } from "../components/SocialAuth";
import { getAdminConsoleUrl, IS_MOCK_MODE } from "../sdk/client";

type AuthMode = "login" | "register" | "reset";

export function AuthStage({
  bootstrap,
  onAuthenticated,
}: {
  bootstrap: PortalBootstrap | null;
  onAuthenticated: () => void;
}) {
  const client = usePortalClient();
  const deepLinks = useMemo(() => parseDeepLink(), []);
  const [mode, setMode] = useState<AuthMode>(() => (deepLinks.inviteCode ? "register" : "login"));
  const [posters, setPosters] = useState<TrendingPosterItem[]>([]);

  // Login state
  const login = useLoginFlow(() => onAuthenticated());
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [tgLoginMode, setTgLoginMode] = useState(false);
  const [tgId, setTgId] = useState("");

  // Register state
  const reg = useRegisterFlow(() => onAuthenticated());
  const [regTab, setRegTab] = useState<"email" | "telegram" | "activate">("email");
  const [regStep, setRegStep] = useState<"form" | "verify">("form");
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regTgId, setRegTgId] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regCode, setRegCode] = useState(deepLinks.inviteCode ?? "");
  const [regVerifyCode, setRegVerifyCode] = useState("");

  // Password reset state
  const resetFlow = usePasswordResetFlow();
  const [resetUser, setResetUser] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetNewPw, setResetNewPw] = useState("");

  useEffect(() => {
    let mounted = true;
    void client.trending
      .listPosters(24)
      .then((list) => {
        if (mounted) setPosters(list);
      })
      .catch(() => {
        if (mounted) setPosters([]);
      });
    return () => {
      mounted = false;
    };
  }, [client]);

  // Automatic Telegram MiniApp login
  useEffect(() => {
    const tg = (
      window as unknown as {
        Telegram?: { WebApp?: { initData?: string; ready?: () => void; expand?: () => void } };
      }
    ).Telegram?.WebApp;
    if (!tg) return;
    tg.ready?.();
    tg.expand?.();
    if (tg.initData && !client.getToken()) {
      void login.loginWithTelegramMiniApp(tg.initData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const siteName = bootstrap?.branding.systemName || "NOIR CINEMA";
  const logoUrl = bootstrap?.branding.logoUrl ? client.resolveUrl(bootstrap.branding.logoUrl) : null;
  const adminUrl = getAdminConsoleUrl();
  const regCfg = bootstrap?.auth.registration;

  // Repeat posters to fill a lush full-bleed mosaic wall
  const mosaicItems = useMemo(() => {
    const valid = posters.filter((p) => Boolean(p.posterUrl));
    if (valid.length === 0) return [];
    const out: TrendingPosterItem[] = [];
    while (out.length < 24) {
      out.push(...valid);
    }
    return out.slice(0, 24);
  }, [posters]);

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    await login.loginWithPassword(username.trim(), password);
  };

  const handleRegStart = async (e: FormEvent) => {
    e.preventDefault();
    if (regTab === "email") {
      const ok = await reg.startEmail({
        username: regUsername.trim(),
        email: regEmail.trim(),
        password: regPassword,
        registrationCode: regCode.trim() || undefined,
      });
      if (ok !== null) setRegStep("verify");
    } else if (regTab === "telegram") {
      const ok = await reg.startTelegram({
        telegramId: regTgId.trim(),
        username: regUsername.trim(),
        registrationCode: regCode.trim() || undefined,
      });
      if (ok?.sent) setRegStep("verify");
    } else {
      await reg.activateExisting({
        username: regUsername.trim(),
        password: regPassword,
        registrationCode: regCode.trim(),
      });
    }
  };

  const handleRegVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (regTab === "email") {
      await reg.verifyEmail({ email: regEmail.trim(), verifyCode: regVerifyCode.trim() });
    } else {
      await reg.verifyTelegram({
        telegramId: regTgId.trim(),
        username: regUsername.trim(),
        code: regVerifyCode.trim(),
        password: regPassword || undefined,
        registrationCode: regCode.trim() || undefined,
      });
    }
  };

  const modeIndex = mode === "login" ? 0 : mode === "register" ? 1 : 2;

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4 sm:p-8 bg-obsidian">
      {/* Full-bleed animated poster mosaic */}
      {mosaicItems.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 grid grid-cols-3 sm:grid-cols-6 gap-3 opacity-35 cinema-mosaic-pan"
        >
          {mosaicItems.map((item, idx) => (
            <div key={`${item.title}-${idx}`} className="aspect-[2/3] overflow-hidden rounded-lg bg-charcoal">
              <img
                src={item.posterUrl}
                alt=""
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          ))}
        </div>
      )}

      {/* Cinematic vignette & warm gold top glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 cinema-vignette" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[360px] rounded-full bg-crimson/15 blur-[120px]"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        {/* Brand marquee */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-gold/30 bg-gold/10 text-[11px] uppercase tracking-[0.25em] text-gold">
            <Film className="w-3.5 h-3.5" />
            PRIVATE SCREENING ROOM
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            {logoUrl && <img src={logoUrl} alt={siteName} className="h-10 w-10 object-contain rounded-lg" />}
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-ivory">
              {siteName}
            </h1>
          </div>
          {IS_MOCK_MODE && (
            <p className="text-xs text-gold/90">
              离线 Mock 影院模式 · 演示账号：demo / tg2fa / mfa / admin（密码任意）
            </p>
          )}
        </div>

        {/* Setup / License Gate */}
        {bootstrap && !bootstrap.setup.initialized && (
          <div className="cinema-card-gold rounded-2xl p-6 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-gold mx-auto" />
            <h2 className="font-display text-xl font-bold">站点尚未完成初始化</h2>
            <p className="text-xs text-ash">请管理员先前往官方控制台完成初始安装向导。</p>
            <a href={`${adminUrl}#/setup`} className="cinema-btn-gold w-full">
              前往初始化向导
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        )}

        {bootstrap && bootstrap.setup.initialized && !bootstrap.license.valid && (
          <div className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-xs text-gold flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold">站点授权受限（{bootstrap.license.state}）</div>
              <p className="text-ivory/80">{bootstrap.license.message || "请联系站点管理员激活或续期授权。"}</p>
              <a href={adminUrl} className="inline-flex items-center gap-1 underline text-gold">
                管理员前往 /admin/ 处理
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}

        {/* Spotlight Auth Card */}
        {(!bootstrap || bootstrap.setup.initialized) && (
          <div className="cinema-card-gold rounded-2xl p-6 sm:p-8 backdrop-blur-xl space-y-6">
            {/* Sliding mode switcher */}
            <div className="relative grid grid-cols-3 p-1 rounded-xl bg-black/50 border border-white/10">
              <div
                aria-hidden="true"
                className="absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-gradient-to-r from-crimson to-red-700 transition-transform duration-300 ease-out"
                style={{ transform: `translateX(${modeIndex * 100}%)` }}
              />
              {(
                [
                  ["login", "会员入场"],
                  ["register", "注册 / 激活"],
                  ["reset", "找回密码"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setMode(id);
                    login.reset();
                    reg.clearError();
                  }}
                  className={`relative z-10 py-2 text-xs font-semibold transition-colors ${
                    mode === id ? "text-white" : "text-ash hover:text-ivory"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* ── LOGIN MODE ─────────────────────────────────────────── */}
            {mode === "login" && (
              <div className="space-y-5">
                {login.error && (
                  <div
                    role="alert"
                    className={`rounded-xl p-4 text-sm space-y-2.5 border ${
                      login.error.isAdminMustUseOfficialConsole
                        ? "border-gold/60 bg-gold/10 text-ivory"
                        : "border-crimson/50 bg-crimson/10 text-red-200"
                    }`}
                  >
                    <p className="font-medium">{login.error.message}</p>
                    {login.error.isAdminMustUseOfficialConsole && (
                      <a href={adminUrl} className="cinema-btn-gold w-full text-xs">
                        前往官方管理后台 /admin/
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {login.error.botUrl && (
                      <a
                        href={login.error.botUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold underline"
                      >
                        打开 Telegram Bot (@{login.error.botUsername || "Bot"})
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}

                {login.stage === "pending_approval" && (
                  <div className="text-center space-y-4 py-3">
                    <Smartphone className="w-11 h-11 text-gold mx-auto" />
                    <div className="space-y-1">
                      <h2 className="font-display text-xl font-bold">等待 Telegram 确认</h2>
                      <p className="text-xs text-ash">
                        {login.approval?.message || "请在 Telegram 机器人消息中点击「允许登录」。"}
                      </p>
                      {login.approvalStatus && (
                        <p className="text-[11px] font-mono text-gold">STATUS: {login.approvalStatus.status}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-center gap-2 text-xs text-ash">
                      <Loader2 className="w-4 h-4 animate-spin text-gold" />
                      实时轮询中…
                    </div>
                    <div className="flex gap-2 justify-center">
                      <button type="button" className="cinema-btn-ghost" onClick={() => void login.resendApproval()}>
                        重发通知
                      </button>
                      <button type="button" className="cinema-btn-ghost" onClick={login.reset}>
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
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-2 text-gold">
                      <ShieldCheck className="w-5 h-5" />
                      <h2 className="font-semibold text-sm">二次验证（{login.mfaChallenge?.mfaRequired}）</h2>
                    </div>
                    <p className="text-xs text-ash">
                      {login.mfaChallenge?.message || "请输入验证器 6 位动态码或 10 位恢复码。"}
                    </p>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      className="cinema-input text-center tracking-[0.35em] text-base font-mono"
                      placeholder="000000"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      required
                    />
                    <div className="flex gap-2">
                      <button type="submit" className="cinema-btn-primary flex-1" disabled={login.submitting}>
                        {login.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        验证入场
                      </button>
                      <button type="button" className="cinema-btn-ghost" onClick={login.reset}>
                        取消
                      </button>
                    </div>
                  </form>
                )}

                {login.stage === "idle" && (
                  <>
                    {!tgLoginMode ? (
                      <form onSubmit={handlePasswordLogin} className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-xs uppercase tracking-wider text-ash">会员账号</label>
                          <input
                            type="text"
                            autoComplete="username"
                            className="cinema-input"
                            placeholder="输入用户名"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs uppercase tracking-wider text-ash">通行密码</label>
                          <input
                            type="password"
                            autoComplete="current-password"
                            className="cinema-input"
                            placeholder="输入密码"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                          />
                        </div>
                        <button type="submit" className="cinema-btn-primary w-full" disabled={login.submitting}>
                          {login.submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                          进入观影大厅
                        </button>
                      </form>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (tgId.trim()) void login.startTelegramLogin(tgId.trim());
                        }}
                        className="space-y-4"
                      >
                        <div className="space-y-1.5">
                          <label className="text-xs uppercase tracking-wider text-ash">Telegram 数字 ID</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            className="cinema-input"
                            placeholder="例如 123456789"
                            value={tgId}
                            onChange={(e) => setTgId(e.target.value)}
                            required
                          />
                        </div>
                        <div className="flex gap-2">
                          <button type="submit" className="cinema-btn-gold flex-1" disabled={login.submitting}>
                            发送 Bot 确认
                          </button>
                          <button type="button" className="cinema-btn-ghost" onClick={() => setTgLoginMode(false)}>
                            密码登录
                          </button>
                        </div>
                      </form>
                    )}

                    {(bootstrap?.auth.google.enabled || bootstrap?.auth.telegram.enabled) && (
                      <div className="space-y-3 pt-4 border-t border-white/10">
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
                        {bootstrap.auth.telegram.enabled && !tgLoginMode && (
                          <button
                            type="button"
                            className="cinema-btn-ghost w-full"
                            onClick={() => setTgLoginMode(true)}
                          >
                            <KeyRound className="w-3.5 h-3.5 text-gold" />
                            Telegram ID 免密确认登录
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ── REGISTER MODE ──────────────────────────────────────── */}
            {mode === "register" && (
              <div className="space-y-4">
                {regCfg && !regCfg.enabled && (
                  <p className="text-xs text-gold">当前站点未开放自助注册，仅可通过已有注册码激活账号。</p>
                )}
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {(
                    [
                      ["email", "邮箱注册"],
                      ["telegram", "TG 注册"],
                      ["activate", "过期激活"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setRegTab(id);
                        setRegStep("form");
                        reg.clearError();
                      }}
                      className={`py-1.5 rounded-lg border transition ${
                        regTab === id
                          ? "border-gold/60 bg-gold/15 text-gold font-semibold"
                          : "border-white/10 text-ash hover:text-ivory"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {reg.error && (
                  <div className="rounded-xl border border-crimson/50 bg-crimson/10 p-3 text-xs text-red-200">
                    {reg.error.message}
                  </div>
                )}
                {regStep === "form" ? (
                  <form onSubmit={handleRegStart} className="space-y-3">
                    <input className="cinema-input" placeholder="用户名" value={regUsername} onChange={(e) => setRegUsername(e.target.value)} required />
                    {regTab === "email" && (
                      <input type="email" className="cinema-input" placeholder="电子邮箱" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required />
                    )}
                    {regTab === "telegram" && (
                      <input inputMode="numeric" className="cinema-input" placeholder="Telegram 数字 ID" value={regTgId} onChange={(e) => setRegTgId(e.target.value)} required />
                    )}
                    <input
                      type="password"
                      className="cinema-input"
                      placeholder={regTab === "telegram" ? "密码（可选）" : "密码（至少 6 位）"}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required={regTab !== "telegram"}
                    />
                    {(regCfg?.requireCode || regTab === "activate" || regCode) && (
                      <input
                        className="cinema-input"
                        placeholder="注册码 / 邀请码"
                        value={regCode}
                        onChange={(e) => setRegCode(e.target.value)}
                        required={Boolean(regCfg?.requireCode || regTab === "activate")}
                      />
                    )}
                    <button type="submit" className="cinema-btn-primary w-full" disabled={reg.submitting}>
                      {reg.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      {regTab === "activate" ? "立即激活账号" : "发送验证码"}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegVerify} className="space-y-3">
                    <p className="text-xs text-ash">请输入 6 位验证码完成开户：</p>
                    <input
                      className="cinema-input text-center tracking-[0.3em] font-mono"
                      placeholder="6 位验证码"
                      value={regVerifyCode}
                      onChange={(e) => setRegVerifyCode(e.target.value)}
                      required
                    />
                    <div className="flex gap-2">
                      <button type="submit" className="cinema-btn-primary flex-1" disabled={reg.submitting}>
                        完成注册
                      </button>
                      <button type="button" className="cinema-btn-ghost" onClick={() => setRegStep("form")}>
                        返回
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* ── PASSWORD RESET MODE ────────────────────────────────── */}
            {mode === "reset" && (
              <div className="space-y-4">
                {resetFlow.error && (
                  <div className="rounded-xl border border-crimson/50 bg-crimson/10 p-3 text-xs text-red-200">
                    {resetFlow.error.message}
                  </div>
                )}
                {resetFlow.stage === "username" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (resetUser.trim()) void resetFlow.requestMethods(resetUser.trim());
                    }}
                    className="space-y-3"
                  >
                    <input className="cinema-input" placeholder="输入您的用户名" value={resetUser} onChange={(e) => setResetUser(e.target.value)} required />
                    <button type="submit" className="cinema-btn-primary w-full" disabled={resetFlow.submitting}>
                      查询可用验证通道
                    </button>
                  </form>
                )}
                {resetFlow.stage === "method" && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-ash">选择找回渠道（防枚举保护）：</p>
                    {resetFlow.methods.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className="cinema-btn-ghost w-full justify-between"
                        onClick={() => void resetFlow.sendCode(m)}
                      >
                        <span>{m === "email" ? "绑定邮箱验证码" : "Telegram Bot 验证码"}</span>
                        <span>→</span>
                      </button>
                    ))}
                    {resetFlow.methods.length === 0 && (
                      <p className="text-xs text-gold">未配置自助找回渠道，请联系管理员重置。</p>
                    )}
                  </div>
                )}
                {resetFlow.stage === "verify" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (resetCode.trim()) void resetFlow.verifyCode(resetCode.trim());
                    }}
                    className="space-y-3"
                  >
                    <input className="cinema-input text-center font-mono tracking-widest" placeholder="输入 6 位验证码" value={resetCode} onChange={(e) => setResetCode(e.target.value)} required />
                    <button type="submit" className="cinema-btn-primary w-full" disabled={resetFlow.submitting}>
                      校验验证码
                    </button>
                  </form>
                )}
                {resetFlow.stage === "reset" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (resetNewPw) void resetFlow.completeReset(resetNewPw);
                    }}
                    className="space-y-3"
                  >
                    <input type="password" className="cinema-input" placeholder="设置新密码（至少 6 位）" minLength={6} value={resetNewPw} onChange={(e) => setResetNewPw(e.target.value)} required />
                    <button type="submit" className="cinema-btn-gold w-full" disabled={resetFlow.submitting}>
                      确认重置密码
                    </button>
                  </form>
                )}
                {resetFlow.stage === "done" && (
                  <div className="text-center space-y-3 py-2">
                    <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                    <p className="text-sm">密码重置成功！</p>
                    <button
                      type="button"
                      className="cinema-btn-primary w-full"
                      onClick={() => {
                        resetFlow.reset();
                        setMode("login");
                      }}
                    >
                      返回会员登录
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-ash">
              <span>CINEMA NOIR PORTAL</span>
              <a href={adminUrl} className="hover:text-gold transition-colors inline-flex items-center gap-1">
                管理员入口 /admin/
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
