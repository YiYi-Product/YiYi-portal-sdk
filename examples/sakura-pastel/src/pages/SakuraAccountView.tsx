import type { SakuraModuleId } from "../components/SakuraNativeModulePanel";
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
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useAccountSecurity, useDeepLinks, usePortalClient } from "../hooks";

export function SakuraAccountView({ onOpenModule }: { onOpenModule: (mod: SakuraModuleId) => void }) {
  const client = usePortalClient();
  const deepLinks = useDeepLinks();
  const { profile, sessions, security, loading, reload } = useAccountSecurity();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [tg2faPassword, setTg2faPassword] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailStep, setEmailStep] = useState<"idle" | "verify">("idle");
  const [tgInput, setTgInput] = useState("");
  const [tgCode, setTgCode] = useState("");
  const [tgStep, setTgStep] = useState<"idle" | "verify">("idle");
  const [botBindCode, setBotBindCode] = useState("");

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

  if (loading && !profile) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-sakura-500" />
        加载个人小屋…
      </div>
    );
  }

  const avatarSrc = profile?.avatarUrl ? client.resolveUrl(profile.avatarUrl) : null;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-ink">个人小屋与账号安全</h2>

      {notice && (
        <div className="sakura-card px-4 py-3 bg-emerald-50 border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4" />
          {notice}
        </div>
      )}
      {errMsg && <div className="sakura-card px-4 py-3 bg-rose-50 border-rose-200 text-rose-600 text-xs">{errMsg}</div>}

      {deepLinks.tgBindToken && (
        <section className="sakura-card p-5 border-sakura-400/50 space-y-3">
          <h3 className="text-sm font-bold text-sakura-600">检测到 Telegram Bot 绑定链接</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="sakura-btn-soft text-xs"
              disabled={busy}
              onClick={() =>
                void runAction(async () => {
                  const res = await client.bindings.startTelegramFromBotLink(deepLinks.tgBindToken!);
                  setNotice(`验证码已发送到 Telegram (${res.telegramId})`);
                })
              }
            >
              发送验证码到 Bot
            </button>
            <input className="sakura-input w-36 py-1.5 text-xs font-mono" placeholder="6 位验证码" value={botBindCode} onChange={(e) => setBotBindCode(e.target.value)} />
            <button
              type="button"
              className="sakura-btn py-1.5 px-4 text-xs"
              disabled={busy || !botBindCode.trim()}
              onClick={() =>
                void runAction(async () => {
                  const res = await client.bindings.verifyTelegramFromBotLink(deepLinks.tgBindToken!, botBindCode);
                  setNotice(res.message || "Telegram 绑定成功！");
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="sakura-card p-6 space-y-4">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Camera className="w-4 h-4 text-sakura-500" />
            专属头像
          </h3>
          <div className="flex items-center gap-4">
            {avatarSrc ? (
              <img src={avatarSrc} alt={profile?.username || "Avatar"} className="w-16 h-16 rounded-full object-cover border-2 border-pink-200" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-sakura-500 to-wisteria-500 text-white flex items-center justify-center text-2xl font-bold">
                {(profile?.username || "S").slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="space-y-2">
              <div className="font-bold text-sm">{profile?.username}</div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      void runAction(async () => {
                        await client.me.uploadAvatar(f);
                        setNotice("头像换新成功啦！");
                        await reload();
                      });
                    }
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                />
                <button type="button" className="sakura-btn-soft text-xs py-1.5" disabled={busy} onClick={() => fileRef.current?.click()}>
                  更换头像 (≤2MB)
                </button>
                {avatarSrc && (
                  <button
                    type="button"
                    className="sakura-btn-soft text-xs py-1.5 text-rose-600"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await client.me.deleteAvatar();
                        setNotice("已移除自定义头像");
                        await reload();
                      })
                    }
                  >
                    移除
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-pink-100">
            <button type="button" className="sakura-btn-soft text-xs" onClick={() => onOpenModule("security")}>
              <Shield className="w-3.5 h-3.5 text-sakura-500" />
              官方安全中心
            </button>
            <button type="button" className="sakura-btn-soft text-xs" onClick={() => onOpenModule("sessions")}>
              <Smartphone className="w-3.5 h-3.5 text-wisteria-500" />
              管理全部设备
            </button>
          </div>
        </section>

        <section className="sakura-card p-6 space-y-3.5">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-wisteria-500" />
            修改登录密码
          </h3>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void runAction(async () => {
                await client.me.changePassword(newPassword, profile?.hasPassword ? oldPassword : undefined);
                setOldPassword("");
                setNewPassword("");
                setNotice("密码修改成功，其他设备已自动下线");
              });
            }}
            className="space-y-3"
          >
            {profile?.hasPassword && (
              <input type="password" className="sakura-input" placeholder="当前密码" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} required />
            )}
            <input type="password" minLength={6} className="sakura-input" placeholder="新密码（至少 6 位）" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            <button type="submit" className="sakura-btn text-xs" disabled={busy}>
              保存新密码
            </button>
          </form>
        </section>
      </div>

      {/* TG 2FA + Email/Telegram Bindings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="sakura-card p-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Shield className="w-4 h-4 text-sakura-500" />
              Telegram 登录两步保护
            </h3>
            <span className={`whitespace-nowrap shrink-0 rounded-full px-3 py-0.5 text-[11px] font-bold ${security?.effectiveTg2fa ? "bg-emerald-100 text-emerald-700" : "bg-sakura-100 text-ink-muted"}`}>
              {security?.effectiveTg2fa ? "守护中" : "未开启"}
            </span>
          </div>
          <p className="text-xs text-ink-muted">
            站点策略：{security?.siteMode || "OPTIONAL"} · TG 绑定：{security?.telegramBound ? "已绑定" : "未绑定"}
          </p>
          {security?.canToggle && (
            <div className="flex gap-2">
              <input type="password" className="sakura-input text-xs flex-1" placeholder="当前密码（选填）" value={tg2faPassword} onChange={(e) => setTg2faPassword(e.target.value)} />
              <button
                type="button"
                className="sakura-btn-soft text-xs shrink-0"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    if (security.effectiveTg2fa) {
                      const res = await client.security.requestDisableTg2fa(tg2faPassword ? { password: tg2faPassword } : undefined);
                      setNotice(res.message || "已提交关闭请求");
                    } else {
                      await client.security.enableTg2fa(tg2faPassword ? { password: tg2faPassword } : {});
                      setNotice("已开启 TG 两步守护！");
                    }
                    setTg2faPassword("");
                    await reload();
                  })
                }
              >
                {security.effectiveTg2fa ? "申请关闭" : "立即开启"}
              </button>
            </div>
          )}
        </section>

        <section className="sakura-card p-6 space-y-4">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Mail className="w-4 h-4 text-wisteria-500" />
            邮箱与 Telegram 绑定
          </h3>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-ink-muted">邮箱</span>
              <span className={profile?.hasEmail ? "text-emerald-600 font-semibold" : "text-ink-soft"}>
                {profile?.hasEmail ? "已绑定" : "未绑定"}
              </span>
            </div>
            {emailStep === "idle" ? (
              <div className="flex gap-2">
                <input type="email" className="sakura-input text-xs flex-1" placeholder="输入邮箱地址" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} />
                <button
                  type="button"
                  className="sakura-btn-soft text-xs shrink-0"
                  disabled={busy || !emailInput.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      await client.bindings.startEmail(emailInput.trim());
                      setEmailStep("verify");
                      setNotice("邮箱验证码已发送~");
                    })
                  }
                >
                  发验证码
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input className="sakura-input text-xs font-mono flex-1" placeholder="验证码" value={emailCode} onChange={(e) => setEmailCode(e.target.value)} />
                <button
                  type="button"
                  className="sakura-btn text-xs py-1.5 px-4 shrink-0"
                  disabled={busy || !emailCode.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      await client.bindings.verifyEmail(emailInput.trim(), emailCode.trim());
                      setEmailStep("idle");
                      setEmailInput("");
                      setEmailCode("");
                      setNotice("邮箱绑定成功！");
                      await reload();
                    })
                  }
                >
                  验证
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-pink-100">
            <div className="flex justify-between text-xs">
              <span className="text-ink-muted flex items-center gap-1">
                <Send className="w-3 h-3" />
                Telegram
              </span>
              <span className={profile?.hasTelegram ? "text-emerald-600 font-semibold" : "text-ink-soft"}>
                {profile?.hasTelegram ? "已绑定" : "未绑定"}
              </span>
            </div>
            {tgStep === "idle" ? (
              <div className="flex gap-2">
                <input inputMode="numeric" className="sakura-input text-xs font-mono flex-1" placeholder="Telegram 数字 ID" value={tgInput} onChange={(e) => setTgInput(e.target.value)} />
                <button
                  type="button"
                  className="sakura-btn-soft text-xs shrink-0"
                  disabled={busy || !tgInput.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      await client.bindings.startTelegram(tgInput.trim());
                      setTgStep("verify");
                      setNotice("Telegram 验证码已发送~");
                    })
                  }
                >
                  发验证码
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input className="sakura-input text-xs font-mono flex-1" placeholder="Bot 验证码" value={tgCode} onChange={(e) => setTgCode(e.target.value)} />
                <button
                  type="button"
                  className="sakura-btn text-xs py-1.5 px-4 shrink-0"
                  disabled={busy || !tgCode.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      await client.bindings.verifyTelegram(tgInput.trim(), tgCode.trim());
                      setTgStep("idle");
                      setTgInput("");
                      setTgCode("");
                      setNotice("Telegram 绑定成功！");
                      await reload();
                    })
                  }
                >
                  验证
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Active Sessions */}
      <section className="sakura-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-sakura-500" />
            已登录设备 ({sessions.length})
          </h3>
          {sessions.some((s) => !s.current) && (
            <button
              type="button"
              className="sakura-btn-soft text-xs text-rose-600"
              disabled={busy}
              onClick={() =>
                void runAction(async () => {
                  const res = await client.sessions.revokeOthers();
                  setNotice(`已下线 ${res.revokedCount} 台其他设备`);
                  await reload();
                })
              }
            >
              一键下线其他设备
            </button>
          )}
        </div>
        <div className="space-y-2.5">
          {sessions.map((s) => (
            <div key={s.id} className="rounded-2xl bg-sakura-50/70 border border-pink-100 px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold text-ink">
                  <span className="truncate">{s.deviceName || s.clientName}</span>
                  {s.current && <span className="whitespace-nowrap shrink-0 rounded-full bg-sakura-100 text-sakura-600 px-2 py-0.5 text-[10px]">当前</span>}
                  {s.streaming && <span className="whitespace-nowrap shrink-0 rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px]">播放中</span>}
                </div>
                <div className="text-[11px] text-ink-soft mt-0.5">
                  {s.clientName} · {s.remoteEndPoint || "未知 IP"}
                </div>
              </div>
              {!s.current && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      await client.sessions.revoke(s.id);
                      setNotice("已下线该设备");
                      await reload();
                    })
                  }
                  className="sakura-btn-soft p-2 text-rose-500"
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
