import type { BentoModuleId } from "../components/NativeModulePanel";
import {
  Camera,
  Check,
  KeyRound,
  Loader2,
  Mail,
  Send,
  Shield,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useAccountSecurity, useDeepLinks, usePortalClient } from "../hooks";

export interface AccountViewProps {
  onOpenModule: (module: BentoModuleId) => void;
}

export function AccountView({ onOpenModule }: AccountViewProps) {
  const client = usePortalClient();
  const deepLinks = useDeepLinks();
  const { profile, sessions, security, loading, reload } = useAccountSecurity();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Password change
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Email bind
  const [emailInput, setEmailInput] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailStep, setEmailStep] = useState<"idle" | "verify">("idle");

  // TG bind
  const [tgInput, setTgInput] = useState("");
  const [tgCode, setTgCode] = useState("");
  const [tgStep, setTgStep] = useState<"idle" | "verify">("idle");
  const [botBindCode, setBotBindCode] = useState("");

  // TG 2FA toggle password
  const [tg2faPassword, setTg2faPassword] = useState("");

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    setErrMsg(null);
    try {
      await fn();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "操作失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarUpload = async (file: File | null) => {
    if (!file) return;
    await runAction(async () => {
      await client.me.uploadAvatar(file);
      setNotice("头像已更新");
      await reload();
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAvatarDelete = async () => {
    await runAction(async () => {
      await client.me.deleteAvatar();
      setNotice("头像已移除");
      await reload();
    });
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    await runAction(async () => {
      await client.me.changePassword(newPassword, profile?.hasPassword ? oldPassword : undefined);
      setOldPassword("");
      setNewPassword("");
      setNotice("密码已更新，其他设备会话将失效");
    });
  };

  const handleRevokeSession = async (id: number) => {
    await runAction(async () => {
      await client.sessions.revoke(id);
      setNotice("已下线指定设备");
      await reload();
    });
  };

  const handleRevokeOthers = async () => {
    await runAction(async () => {
      const res = await client.sessions.revokeOthers();
      setNotice(`已下线 ${res.revokedCount} 台其他设备`);
      await reload();
    });
  };

  const handleToggleTg2fa = async () => {
    if (!security) return;
    await runAction(async () => {
      if (security.effectiveTg2fa) {
        const res = await client.security.requestDisableTg2fa(
          tg2faPassword ? { password: tg2faPassword } : undefined,
        );
        setNotice(res.message || "已提交关闭 TG 两步登录请求");
      } else {
        await client.security.enableTg2fa(tg2faPassword ? { password: tg2faPassword } : {});
        setNotice("已开启 TG 两步登录保护");
      }
      setTg2faPassword("");
      await reload();
    });
  };

  if (loading && !profile) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        加载账号与安全中心…
      </div>
    );
  }

  const avatarSrc = profile?.avatarUrl ? client.resolveUrl(profile.avatarUrl) : null;

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">ACCOUNT & SECURITY</div>
        <h2 className="text-xl font-semibold tracking-tight">账号资料与安全防护</h2>
      </div>

      {notice && (
        <div className="bento-card px-4 py-3 border-ok/40 bg-ok/10 text-ok text-xs flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Check className="w-4 h-4" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} aria-label="关闭">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {errMsg && <div className="bento-card px-4 py-3 border-err/40 bg-err/10 text-err text-xs">{errMsg}</div>}

      {/* Bot Deep-Link Telegram Bind */}
      {deepLinks.tgBindToken && (
        <section className="bento-card p-5 border-accent/40 space-y-3">
          <h3 className="text-sm font-semibold text-accent">检测到 Telegram Bot 绑定链接</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="bento-btn-ghost text-xs"
              disabled={busy}
              onClick={() =>
                void runAction(async () => {
                  const res = await client.bindings.startTelegramFromBotLink(deepLinks.tgBindToken!);
                  setNotice(`6 位验证码已发送至 Telegram (${res.telegramId})`);
                })
              }
            >
              发送验证码到 Bot
            </button>
            <input
              className="bento-input w-36 py-1.5 text-xs font-mono"
              placeholder="6 位验证码"
              value={botBindCode}
              onChange={(e) => setBotBindCode(e.target.value)}
            />
            <button
              type="button"
              className="bento-btn-primary text-xs py-1.5"
              disabled={busy || !botBindCode.trim()}
              onClick={() =>
                void runAction(async () => {
                  const res = await client.bindings.verifyTelegramFromBotLink(deepLinks.tgBindToken!, botBindCode);
                  setNotice(res.message || "Telegram 绑定完成");
                  setBotBindCode("");
                  await reload();
                })
              }
            >
              确认绑定
            </button>
          </div>
        </section>
      )}

      {/* Row 1: Avatar + Password */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bento-card p-5 space-y-4">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Camera className="w-4 h-4 text-accent" />
            头像与身份标识
          </h3>
          <div className="flex items-center gap-4">
            {avatarSrc ? (
              <img src={avatarSrc} alt={profile?.username || "Avatar"} className="w-16 h-16 rounded-2xl object-cover border border-hairline" />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-accent-soft text-accent flex items-center justify-center text-2xl font-bold">
                {(profile?.username || "U").slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="space-y-2">
              <div className="text-sm font-semibold">{profile?.username}</div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleAvatarUpload(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  className="bento-btn-ghost text-xs py-1.5"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  上传头像 (≤2MB)
                </button>
                {avatarSrc && (
                  <button
                    type="button"
                    className="bento-btn-ghost text-xs py-1.5 text-err"
                    disabled={busy}
                    onClick={() => void handleAvatarDelete()}
                  >
                    移除
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-hairline flex flex-wrap gap-2">
            <button type="button" className="bento-btn-ghost text-xs" onClick={() => onOpenModule("security")}>
              <Shield className="w-3.5 h-3.5 text-accent" />
              官方安全微视图
            </button>
            <button type="button" className="bento-btn-ghost text-xs" onClick={() => onOpenModule("sessions")}>
              <Smartphone className="w-3.5 h-3.5 text-accent" />
              官方设备微视图
            </button>
          </div>
        </section>

        <section className="bento-card p-5 space-y-3.5">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-accent" />
            修改登录密码
          </h3>
          <form onSubmit={handlePasswordChange} className="space-y-3">
            {profile?.hasPassword && (
              <input
                type="password"
                className="bento-input"
                placeholder="当前密码"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                required
              />
            )}
            <input
              type="password"
              minLength={6}
              className="bento-input"
              placeholder="新密码（至少 6 位）"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <button type="submit" className="bento-btn-primary text-xs" disabled={busy}>
              保存新密码
            </button>
          </form>
        </section>
      </div>

      {/* Row 2: TG 2FA + Email/Telegram Bindings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bento-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Shield className="w-4 h-4 text-accent" />
              Telegram 登录两步验证
            </h3>
            <span
              className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                security?.effectiveTg2fa ? "bg-ok/15 text-ok" : "bg-subtle text-ink-muted"
              }`}
            >
              {security?.effectiveTg2fa ? "已启用" : "未启用"}
            </span>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            站点策略：{security?.siteMode || "OPTIONAL"} · Telegram 绑定：{security?.telegramBound ? "已绑定" : "未绑定"}
          </p>
          {security?.canToggle ? (
            <div className="flex gap-2">
              <input
                type="password"
                className="bento-input text-xs flex-1"
                placeholder="当前密码（按站点策略选填）"
                value={tg2faPassword}
                onChange={(e) => setTg2faPassword(e.target.value)}
              />
              <button type="button" className="bento-btn-ghost text-xs shrink-0" disabled={busy} onClick={() => void handleToggleTg2fa()}>
                {security.effectiveTg2fa ? "申请关闭" : "立即开启"}
              </button>
            </div>
          ) : (
            <p className="text-xs text-ink-faint">请先绑定 Telegram 或遵循站点强制策略。</p>
          )}
        </section>

        <section className="bento-card p-5 space-y-4">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Mail className="w-4 h-4 text-accent" />
            邮箱与 Telegram 绑定
          </h3>

          {/* Email binding */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-muted">邮箱状态</span>
              <span className={profile?.hasEmail ? "text-ok font-medium" : "text-ink-faint"}>
                {profile?.hasEmail ? "已绑定" : "未绑定"}
              </span>
            </div>
            {emailStep === "idle" ? (
              <div className="flex gap-2">
                <input
                  type="email"
                  className="bento-input text-xs flex-1"
                  placeholder="绑定 / 更换邮箱地址"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                />
                <button
                  type="button"
                  className="bento-btn-ghost text-xs shrink-0"
                  disabled={busy || !emailInput.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      await client.bindings.startEmail(emailInput.trim());
                      setEmailStep("verify");
                      setNotice("邮箱验证码已发送");
                    })
                  }
                >
                  发验证码
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  className="bento-input text-xs font-mono flex-1"
                  placeholder="输入邮箱验证码"
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value)}
                />
                <button
                  type="button"
                  className="bento-btn-primary text-xs shrink-0"
                  disabled={busy || !emailCode.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      await client.bindings.verifyEmail(emailInput.trim(), emailCode.trim());
                      setEmailStep("idle");
                      setEmailInput("");
                      setEmailCode("");
                      setNotice("邮箱绑定成功");
                      await reload();
                    })
                  }
                >
                  确认
                </button>
              </div>
            )}
          </div>

          {/* Telegram binding */}
          <div className="space-y-2 pt-2 border-t border-hairline">
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-muted flex items-center gap-1">
                <Send className="w-3 h-3" />
                Telegram 状态
              </span>
              <span className={profile?.hasTelegram ? "text-ok font-medium" : "text-ink-faint"}>
                {profile?.hasTelegram ? "已绑定" : "未绑定"}
              </span>
            </div>
            {tgStep === "idle" ? (
              <div className="flex gap-2">
                <input
                  inputMode="numeric"
                  className="bento-input text-xs font-mono flex-1"
                  placeholder="Telegram 数字 ID"
                  value={tgInput}
                  onChange={(e) => setTgInput(e.target.value)}
                />
                <button
                  type="button"
                  className="bento-btn-ghost text-xs shrink-0"
                  disabled={busy || !tgInput.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      await client.bindings.startTelegram(tgInput.trim());
                      setTgStep("verify");
                      setNotice("Telegram 验证码已发送");
                    })
                  }
                >
                  发验证码
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  className="bento-input text-xs font-mono flex-1"
                  placeholder="输入 Bot 验证码"
                  value={tgCode}
                  onChange={(e) => setTgCode(e.target.value)}
                />
                <button
                  type="button"
                  className="bento-btn-primary text-xs shrink-0"
                  disabled={busy || !tgCode.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      await client.bindings.verifyTelegram(tgInput.trim(), tgCode.trim());
                      setTgStep("idle");
                      setTgInput("");
                      setTgCode("");
                      setNotice("Telegram 绑定成功");
                      await reload();
                    })
                  }
                >
                  确认
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Row 3: Active Sessions */}
      <section className="bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-accent" />
              活跃登录会话 ({sessions.length})
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">发现异常设备可一键吊销其令牌。</p>
          </div>
          {sessions.some((s) => !s.current) && (
            <button type="button" className="bento-btn-ghost text-xs text-err" disabled={busy} onClick={() => void handleRevokeOthers()}>
              下线全部其他设备
            </button>
          )}
        </div>

        <div className="divide-y divide-hairline">
          {sessions.map((s) => (
            <div key={s.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span className="truncate">{s.deviceName || s.clientName}</span>
                  {s.current && (
                    <span className="whitespace-nowrap shrink-0 rounded-full bg-accent-soft text-accent px-2 py-0.5 text-[10px] font-semibold">
                      当前设备
                    </span>
                  )}
                  {s.streaming && (
                    <span className="whitespace-nowrap shrink-0 rounded-full bg-ok/15 text-ok px-2 py-0.5 text-[10px] font-semibold">
                      播放中
                    </span>
                  )}
                </div>
                <div className="text-xs text-ink-faint mt-0.5">
                  {s.clientName} · {s.remoteEndPoint || "未知 IP"} · 最近活跃{" "}
                  {s.lastActivityAt ? new Date(s.lastActivityAt).toLocaleString() : "—"}
                </div>
              </div>
              {!s.current && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRevokeSession(s.id)}
                  className="bento-btn-ghost p-2 text-ink-faint hover:text-err shrink-0"
                  aria-label={`下线 ${s.deviceName || s.clientName}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
