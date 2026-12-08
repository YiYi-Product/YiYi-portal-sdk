import { parseDeepLink, type PortalBootstrap } from "@yiyi/portal-sdk";
import {
  useLoginFlow,
  usePasswordResetFlow,
  usePortalClient,
  useRegisterFlow,
} from "@yiyi/portal-sdk/react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { GoogleSignInButton, TelegramLoginWidget } from "../components/SocialAuth";
import { getAdminConsoleUrl, IS_MOCK_MODE } from "../sdk/client";

type AuthTab = "auth" | "register" | "recover";

export function TerminalAuth({
  bootstrap,
  onAuthenticated,
}: {
  bootstrap: PortalBootstrap | null;
  onAuthenticated: () => void;
}) {
  const client = usePortalClient();
  const deepLinks = useMemo(() => parseDeepLink(), []);
  const [tab, setTab] = useState<AuthTab>(() => (deepLinks.inviteCode ? "register" : "auth"));
  const [bootLines, setBootLines] = useState(1);

  const login = useLoginFlow(() => onAuthenticated());
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [tgMode, setTgMode] = useState(false);
  const [tgId, setTgId] = useState("");

  const reg = useRegisterFlow(() => onAuthenticated());
  const [regMode, setRegMode] = useState<"email" | "telegram" | "activate">("email");
  const [regStep, setRegStep] = useState<"form" | "verify">("form");
  const [regUser, setRegUser] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regTgId, setRegTgId] = useState("");
  const [regPass, setRegPass] = useState("");
  const [regCode, setRegCode] = useState(deepLinks.inviteCode ?? "");
  const [regOtp, setRegOtp] = useState("");

  const resetFlow = usePasswordResetFlow();
  const [resetUser, setResetUser] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPw, setResetNewPw] = useState("");

  // Boot sequence animation
  useEffect(() => {
    const timers = [180, 420, 680].map((ms, idx) =>
      setTimeout(() => setBootLines(idx + 2), ms),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  // Telegram MiniApp auto-login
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

  const siteName = bootstrap?.branding.systemName || "YIYI::GRID";
  const adminUrl = getAdminConsoleUrl();
  const regCfg = bootstrap?.auth.registration;

  const handleRegStart = async (e: FormEvent) => {
    e.preventDefault();
    if (regMode === "email") {
      const ok = await reg.startEmail({
        username: regUser.trim(),
        email: regEmail.trim(),
        password: regPass,
        registrationCode: regCode.trim() || undefined,
      });
      if (ok !== null) setRegStep("verify");
    } else if (regMode === "telegram") {
      const ok = await reg.startTelegram({
        telegramId: regTgId.trim(),
        username: regUser.trim(),
        registrationCode: regCode.trim() || undefined,
      });
      if (ok?.sent) setRegStep("verify");
    } else {
      await reg.activateExisting({
        username: regUser.trim(),
        password: regPass,
        registrationCode: regCode.trim(),
      });
    }
  };

  const handleRegVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (regMode === "email") {
      await reg.verifyEmail({ email: regEmail.trim(), verifyCode: regOtp.trim() });
    } else {
      await reg.verifyTelegram({
        telegramId: regTgId.trim(),
        username: regUser.trim(),
        code: regOtp.trim(),
        password: regPass || undefined,
        registrationCode: regCode.trim() || undefined,
      });
    }
  };

  return (
    <div className="min-h-screen hud-bg flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl space-y-4">
        {/* Terminal Boot Sequence Header */}
        <div className="hud-panel p-4 sm:p-5 text-xs space-y-1.5">
          <div className="flex items-center justify-between border-b border-matrix/25 pb-2 mb-2">
            <span className="flex items-center gap-2 text-matrix font-bold tracking-wider">
              <Terminal className="w-4 h-4" />
              {siteName} // TERMINAL_GATEWAY
            </span>
            <span className="text-[11px] text-cyanHud">
              {IS_MOCK_MODE ? "[MODE: OFFLINE_MOCK]" : "[MODE: LIVE_LINK]"}
            </span>
          </div>
          <div className="text-matrix/90">&gt; BOOTING YIYI-PORTAL-HUD v1.0 ... [OK]</div>
          {bootLines >= 2 && (
            <div className="text-cyanHud">
              &gt; LINKING YIYI GATEWAY ({bootstrap?.contractVersion || "1.0"}) ... [OK]
            </div>
          )}
          {bootLines >= 3 && (
            <div className={bootstrap?.license.valid === false ? "text-amberHud" : "text-matrix/90"}>
              &gt; LICENSE TELEMETRY ... [{bootstrap?.license.state || "ACTIVE"}] // SCOPE: PORTAL_ISOLATED
            </div>
          )}
          {bootLines >= 4 && (
            <div className="text-dimHud">
              &gt; {IS_MOCK_MODE ? "MOCK CREDENTIALS: demo | tg2fa | mfa (123456) | admin (any pass)" : "READY FOR OPERATOR HANDSHAKE"}
              <span className="hud-cursor ml-1" />
            </div>
          )}
        </div>

        {/* Setup / License Gate */}
        {bootstrap && !bootstrap.setup.initialized && (
          <div className="hud-panel p-5 border-amberHud/70 space-y-3 text-xs">
            <div className="text-amberHud font-bold">[SETUP_REQUIRED] INITIALIZATION PENDING</div>
            <p className="text-dimHud">Run first-time administrator setup on the official console.</p>
            <a href={`${adminUrl}#/setup`} className="hud-btn w-full">
              OPEN /admin/#/setup <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {bootstrap && bootstrap.setup.initialized && !bootstrap.license.valid && (
          <div className="hud-panel p-4 border-amberHud/70 text-xs text-amberHud flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">[LICENSE_RESTRICTED] STATE={bootstrap.license.state}</div>
              <div>{bootstrap.license.message || "Contact site operator to restore active license."}</div>
              <a href={adminUrl} className="underline text-cyanHud inline-flex items-center gap-1">
                ADMIN_CONSOLE /admin/ <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}

        {/* Main Tactical Auth Box */}
        {(!bootstrap || bootstrap.setup.initialized) && (
          <div className="hud-panel p-5 sm:p-6 space-y-5">
            {/* Clickable Tactical Tabs */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(
                [
                  ["auth", "[01] AUTH"],
                  ["register", "[02] REGISTER"],
                  ["recover", "[03] RECOVER"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    login.reset();
                    reg.clearError();
                  }}
                  className={`py-2 px-2 border font-bold tracking-wider transition ${
                    tab === id
                      ? "border-matrix bg-matrix/15 text-matrix"
                      : "border-cyanHud/25 text-dimHud hover:text-cyanHud hover:border-cyanHud/60"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* ── [01] AUTH ──────────────────────────────────────────── */}
            {tab === "auth" && (
              <div className="space-y-4">
                {login.error && (
                  <div
                    role="alert"
                    className={`p-3.5 border text-xs space-y-2.5 ${
                      login.error.isAdminMustUseOfficialConsole
                        ? "border-amberHud bg-amberHud/10 text-amberHud"
                        : "border-alertHud bg-alertHud/10 text-alertHud"
                    }`}
                  >
                    <div className="font-bold">
                      [{login.error.code || `HTTP_${login.error.status}`}] {login.error.message}
                    </div>
                    {login.error.isAdminMustUseOfficialConsole && (
                      <a href={adminUrl} className="hud-btn w-full">
                        REDIRECT TO OFFICIAL /admin/ CONSOLE <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {login.error.botUrl && (
                      <a href={login.error.botUrl} target="_blank" rel="noopener noreferrer" className="underline text-cyanHud inline-flex items-center gap-1">
                        OPEN TELEGRAM BOT (@{login.error.botUsername || "bot"}) <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}

                {login.stage === "pending_approval" && (
                  <div className="space-y-3 border border-cyanHud/35 bg-void/70 p-4 text-xs">
                    <div className="text-cyanHud font-bold">
                      &gt; TELEGRAM_2FA_CHALLENGE // AWAITING CONFIRMATION
                    </div>
                    <p className="text-dimHud">{login.approval?.message || "Approve login in Telegram Bot."}</p>
                    <div className="flex items-center gap-2 text-matrix">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      POLLING STATUS: {login.approvalStatus?.status || "PENDING"}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" className="hud-btn-cyan" onClick={() => void login.resendApproval()}>
                        RESEND_PROMPT
                      </button>
                      <button type="button" className="hud-btn-cyan" onClick={login.reset}>
                        ABORT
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
                    className="space-y-3"
                  >
                    <div className="text-xs text-cyanHud font-bold">
                      &gt; MFA_CHALLENGE [{login.mfaChallenge?.mfaRequired}]
                    </div>
                    <p className="text-xs text-dimHud">
                      {login.mfaChallenge?.message || "Enter 6-digit TOTP or 10-char recovery code."}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-matrix font-bold shrink-0">CODE&gt;</span>
                      <input
                        className="hud-input tracking-[0.3em]"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value)}
                        required
                      />
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="hud-btn flex-1" disabled={login.submitting}>
                        VERIFY_MFA
                      </button>
                      <button type="button" className="hud-btn-cyan" onClick={login.reset}>
                        ABORT
                      </button>
                    </div>
                  </form>
                )}

                {login.stage === "idle" && (
                  <>
                    {!tgMode ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (username.trim() && password) {
                            void login.loginWithPassword(username.trim(), password);
                          }
                        }}
                        className="space-y-3.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <label className="text-xs text-matrix font-bold w-16 shrink-0">USER&gt;</label>
                          <input
                            type="text"
                            autoComplete="username"
                            className="hud-input"
                            placeholder="username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                          />
                        </div>
                        <div className="flex items-center gap-2.5">
                          <label className="text-xs text-matrix font-bold w-16 shrink-0">PASS&gt;</label>
                          <input
                            type="password"
                            autoComplete="current-password"
                            className="hud-input"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                          />
                        </div>
                        <button type="submit" className="hud-btn w-full" disabled={login.submitting}>
                          {login.submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          &gt; EXEC_LOGIN --scope=PORTAL
                        </button>
                      </form>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (tgId.trim()) void login.startTelegramLogin(tgId.trim());
                        }}
                        className="space-y-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <label className="text-xs text-cyanHud font-bold w-16 shrink-0">TGID&gt;</label>
                          <input
                            inputMode="numeric"
                            className="hud-input"
                            placeholder="123456789"
                            value={tgId}
                            onChange={(e) => setTgId(e.target.value)}
                            required
                          />
                        </div>
                        <div className="flex gap-2">
                          <button type="submit" className="hud-btn flex-1" disabled={login.submitting}>
                            SEND_TG_APPROVAL
                          </button>
                          <button type="button" className="hud-btn-cyan" onClick={() => setTgMode(false)}>
                            PASS_MODE
                          </button>
                        </div>
                      </form>
                    )}

                    {(bootstrap?.auth.google.enabled || bootstrap?.auth.telegram.enabled) && (
                      <div className="pt-3 border-t border-cyanHud/20 space-y-2.5">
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
                        {bootstrap.auth.telegram.enabled && !tgMode && (
                          <button type="button" className="hud-btn-cyan w-full" onClick={() => setTgMode(true)}>
                            &gt; AUTH_VIA_TELEGRAM_ID
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ── [02] REGISTER ──────────────────────────────────────── */}
            {tab === "register" && (
              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ["email", "EMAIL"],
                      ["telegram", "TELEGRAM"],
                      ["activate", "ACTIVATE"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setRegMode(id);
                        setRegStep("form");
                        reg.clearError();
                      }}
                      className={`py-1.5 border ${
                        regMode === id ? "border-cyanHud text-cyanHud bg-cyanHud/10" : "border-white/10 text-dimHud"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {reg.error && <div className="border border-alertHud bg-alertHud/10 p-2.5 text-alertHud">[ERR] {reg.error.message}</div>}
                {regStep === "form" ? (
                  <form onSubmit={handleRegStart} className="space-y-2.5">
                    <input className="hud-input" placeholder="USER> username" value={regUser} onChange={(e) => setRegUser(e.target.value)} required />
                    {regMode === "email" && <input type="email" className="hud-input" placeholder="MAIL> email@domain" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required />}
                    {regMode === "telegram" && <input inputMode="numeric" className="hud-input" placeholder="TGID> numeric_id" value={regTgId} onChange={(e) => setRegTgId(e.target.value)} required />}
                    <input type="password" className="hud-input" placeholder={regMode === "telegram" ? "PASS> optional" : "PASS> min 6 chars"} value={regPass} onChange={(e) => setRegPass(e.target.value)} required={regMode !== "telegram"} />
                    {(regCfg?.requireCode || regMode === "activate" || regCode) && (
                      <input className="hud-input" placeholder="CODE> invite / registration code" value={regCode} onChange={(e) => setRegCode(e.target.value)} required={Boolean(regCfg?.requireCode || regMode === "activate")} />
                    )}
                    <button type="submit" className="hud-btn w-full" disabled={reg.submitting}>
                      {regMode === "activate" ? "> EXEC_ACTIVATE" : "> DISPATCH_OTP"}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegVerify} className="space-y-3">
                    <input className="hud-input text-center tracking-widest" placeholder="OTP> 6-digit code" value={regOtp} onChange={(e) => setRegOtp(e.target.value)} required />
                    <div className="flex gap-2">
                      <button type="submit" className="hud-btn flex-1" disabled={reg.submitting}>VERIFY_SIGNUP</button>
                      <button type="button" className="hud-btn-cyan" onClick={() => setRegStep("form")}>BACK</button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* ── [03] RECOVER ───────────────────────────────────────── */}
            {tab === "recover" && (
              <div className="space-y-3 text-xs">
                {resetFlow.error && <div className="border border-alertHud bg-alertHud/10 p-2.5 text-alertHud">[ERR] {resetFlow.error.message}</div>}
                {resetFlow.stage === "username" && (
                  <form onSubmit={(e) => { e.preventDefault(); if (resetUser.trim()) void resetFlow.requestMethods(resetUser.trim()); }} className="space-y-2.5">
                    <input className="hud-input" placeholder="USER> target username" value={resetUser} onChange={(e) => setResetUser(e.target.value)} required />
                    <button type="submit" className="hud-btn w-full" disabled={resetFlow.submitting}>&gt; QUERY_CHANNELS</button>
                  </form>
                )}
                {resetFlow.stage === "method" && (
                  <div className="space-y-2">
                    <div className="text-dimHud">SELECT RECOVERY CHANNEL (ANTI-ENUMERATION):</div>
                    {resetFlow.methods.map((m) => (
                      <button key={m} type="button" className="hud-btn-cyan w-full justify-between" onClick={() => void resetFlow.sendCode(m)}>
                        <span>CHANNEL::{m.toUpperCase()}</span>
                        <span>[SEND]</span>
                      </button>
                    ))}
                  </div>
                )}
                {resetFlow.stage === "verify" && (
                  <form onSubmit={(e) => { e.preventDefault(); if (resetOtp.trim()) void resetFlow.verifyCode(resetOtp.trim()); }} className="space-y-2.5">
                    <input className="hud-input text-center tracking-widest" placeholder="OTP> 6-digit code" value={resetOtp} onChange={(e) => setResetOtp(e.target.value)} required />
                    <button type="submit" className="hud-btn w-full" disabled={resetFlow.submitting}>VERIFY_TOKEN</button>
                  </form>
                )}
                {resetFlow.stage === "reset" && (
                  <form onSubmit={(e) => { e.preventDefault(); if (resetNewPw) void resetFlow.completeReset(resetNewPw); }} className="space-y-2.5">
                    <input type="password" className="hud-input" minLength={6} placeholder="NEW_PASS> min 6 chars" value={resetNewPw} onChange={(e) => setResetNewPw(e.target.value)} required />
                    <button type="submit" className="hud-btn w-full" disabled={resetFlow.submitting}>COMMIT_PASSWORD</button>
                  </form>
                )}
                {resetFlow.stage === "done" && (
                  <div className="space-y-3 text-center py-2">
                    <CheckCircle2 className="w-8 h-8 text-matrix mx-auto" />
                    <div className="text-matrix">[OK] PASSWORD ROTATED</div>
                    <button type="button" className="hud-btn w-full" onClick={() => { resetFlow.reset(); setTab("auth"); }}>
                      RETURN TO AUTH
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-matrix/20 flex items-center justify-between text-[11px] text-dimHud">
              <span>PORTAL_TOKEN_SCOPE=ISOLATED</span>
              <a href={adminUrl} className="text-cyanHud hover:text-matrix inline-flex items-center gap-1">
                /admin/ <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
