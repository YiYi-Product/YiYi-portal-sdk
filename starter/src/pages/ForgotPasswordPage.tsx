import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { usePasswordResetFlow } from "../hooks";

export interface ForgotPasswordPageProps {
  onBack: () => void;
}

export function ForgotPasswordPage({ onBack }: ForgotPasswordPageProps) {
  const flow = usePasswordResetFlow();
  const [usernameInput, setUsernameInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handleUsername = async (e: FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    await flow.requestMethods(usernameInput.trim());
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    await flow.verifyCode(codeInput.trim());
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!newPassword) return;
    await flow.completeReset(newPassword);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md portal-card p-6 sm:p-8 space-y-5">
        <button type="button" className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink" onClick={onBack}>
          <ArrowLeft className="w-3.5 h-3.5" />
          返回登录
        </button>

        <h1 className="text-xl font-bold">找回密码</h1>

        {flow.error && (
          <div role="alert" className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
            {flow.error.message}
          </div>
        )}

        {flow.stage === "username" && (
          <form onSubmit={handleUsername} className="space-y-4">
            <input
              className="portal-input"
              placeholder="输入您的用户名"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              required
            />
            <button type="submit" className="portal-btn w-full" disabled={flow.submitting}>
              {flow.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              下一步
            </button>
          </form>
        )}

        {flow.stage === "method" && (
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">请选择验证方式（若账号已绑定对应通道，将发送 6 位验证码）：</p>
            <div className="flex flex-col gap-2">
              {flow.methods.map((method) => (
                <button
                  key={method}
                  type="button"
                  className="portal-btn-secondary w-full justify-between"
                  disabled={flow.submitting}
                  onClick={() => void flow.sendCode(method)}
                >
                  <span>{method === "email" ? "通过绑定邮箱接收验证码" : "通过 Telegram Bot 接收验证码"}</span>
                  <span>→</span>
                </button>
              ))}
              {flow.methods.length === 0 && (
                <p className="text-xs text-warning">站点暂未开启自助找回渠道，请联系管理员重置密码。</p>
              )}
            </div>
          </div>
        )}

        {flow.stage === "verify" && (
          <form onSubmit={handleVerify} className="space-y-4">
            <p className="text-xs text-ink-muted">验证码已提交发送，请输入收到的 6 位验证码：</p>
            <input
              className="portal-input text-center tracking-widest"
              placeholder="6 位验证码"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              required
            />
            <button type="submit" className="portal-btn w-full" disabled={flow.submitting}>
              {flow.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              验证
            </button>
          </form>
        )}

        {flow.stage === "reset" && (
          <form onSubmit={handleReset} className="space-y-4">
            <input
              type="password"
              className="portal-input"
              placeholder="设置新密码（至少 6 位）"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
            />
            <button type="submit" className="portal-btn w-full" disabled={flow.submitting}>
              {flow.submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              确认重置密码
            </button>
          </form>
        )}

        {flow.stage === "done" && (
          <div className="text-center space-y-4 py-2">
            <CheckCircle2 className="w-10 h-10 text-success mx-auto" />
            <p className="text-sm font-medium">密码已成功重置，请使用新密码重新登录。</p>
            <button type="button" className="portal-btn w-full" onClick={onBack}>
              立即登录
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
