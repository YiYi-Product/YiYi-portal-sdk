import type { PortalBootstrap } from "@yiyi/portal-sdk";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useDeepLinks, useRegisterFlow } from "../hooks";

export interface RegisterPageProps {
  bootstrap: PortalBootstrap | null;
  onBack: () => void;
  onSuccess: () => void;
}

export function RegisterPage({ bootstrap, onBack, onSuccess }: RegisterPageProps) {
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
      await reg.activateExisting({
        username: username.trim(),
        password,
        registrationCode: code.trim(),
      });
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
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md portal-card p-6 sm:p-8 space-y-5">
        <button type="button" className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink" onClick={onBack}>
          <ArrowLeft className="w-3.5 h-3.5" />
          返回登录
        </button>

        <div>
          <h1 className="text-xl font-bold">注册 / 激活账号</h1>
          {regCfg?.full && <p className="text-xs text-warning mt-1">当前注册名额已满，仅支持注册码激活。</p>}
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-control bg-surface-muted text-xs">
          {(
            [
              ["email", "邮箱注册"],
              ["telegram", "TG 注册"],
              ["activate", "续期激活"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`py-1.5 rounded-lg font-medium transition ${
                mode === id ? "bg-accent text-accent-fg" : "text-ink-muted hover:text-ink"
              }`}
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
          <div role="alert" className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
            {reg.error.message}
          </div>
        )}

        {step === "form" ? (
          <form onSubmit={handleStart} className="space-y-3.5">
            <input
              className="portal-input"
              placeholder="用户名"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            {mode === "email" && (
              <input
                type="email"
                className="portal-input"
                placeholder="邮箱地址"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            )}
            {mode === "telegram" && (
              <input
                inputMode="numeric"
                className="portal-input"
                placeholder="Telegram 数字 ID"
                value={telegramId}
                onChange={(e) => setTelegramId(e.target.value)}
                required
              />
            )}
            <input
              type="password"
              className="portal-input"
              placeholder={mode === "telegram" ? "密码（可选）" : "密码（至少 6 位）"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required={mode !== "telegram"}
            />
            {(regCfg?.requireCode || mode === "activate" || code) && (
              <input
                className="portal-input"
                placeholder="注册码 / 邀请码"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required={Boolean(regCfg?.requireCode || mode === "activate")}
              />
            )}
            <button type="submit" className="portal-btn w-full" disabled={reg.submitting}>
              {reg.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "activate" ? "立即激活账号" : "获取验证码"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <p className="text-xs text-ink-muted">
              验证码已发送至 {mode === "email" ? email : `Telegram ID ${telegramId}`}，请在 10 分钟内输入：
            </p>
            <input
              className="portal-input text-center tracking-widest"
              placeholder="6 位验证码"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              required
            />
            <div className="flex gap-2">
              <button type="submit" className="portal-btn flex-1" disabled={reg.submitting}>
                {reg.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                完成注册
              </button>
              <button type="button" className="portal-btn-secondary" onClick={() => setStep("form")}>
                上一步
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
