import { KeyRound, Layers, Loader2, Shield, Smartphone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAccountSecurity, useDeepLinks, usePortalClient } from "../hooks";

export interface AccountPageProps {
  onOpenSection: (section: "security" | "sessions") => void;
}

export function AccountPage({ onOpenSection }: AccountPageProps) {
  const client = usePortalClient();
  const deepLinks = useDeepLinks();
  const { profile, sessions, security, libraries, loading, reload } = useAccountSecurity();

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [tgBindCode, setTgBindCode] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);
    try {
      await client.me.changePassword(newPassword, profile?.hasPassword ? oldPassword : undefined);
      setOldPassword("");
      setNewPassword("");
      setStatusMsg("密码已更新，其他设备会话将失效。");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "密码修改失败");
    }
  };

  const handleToggleLibrary = async (mediaLibraryId: number) => {
    const updated = libraries.map((lib) =>
      lib.mediaLibraryId === mediaLibraryId ? { ...lib, hidden: !lib.hidden } : lib,
    );
    await client.libraries.save(
      updated.map((l) => ({
        mediaLibraryId: l.mediaLibraryId,
        hidden: l.hidden,
        sortOrder: l.sortOrder,
      })),
    );
    await reload();
  };

  const handleBotBindStart = async () => {
    if (!deepLinks.tgBindToken) return;
    setErrMsg(null);
    try {
      const res = await client.bindings.startTelegramFromBotLink(deepLinks.tgBindToken);
      setStatusMsg(`绑定验证码已发送到 Telegram (${res.telegramId})`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "发送验证码失败");
    }
  };

  const handleBotBindVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!deepLinks.tgBindToken || !tgBindCode.trim()) return;
    setErrMsg(null);
    try {
      const res = await client.bindings.verifyTelegramFromBotLink(deepLinks.tgBindToken, tgBindCode);
      setStatusMsg(res.message || "Telegram 绑定已提交完成");
      await reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "绑定验证失败");
    }
  };

  if (loading && !profile) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载账号与安全设置...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-control border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {statusMsg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-control border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {errMsg}
        </div>
      )}

      {/* Bot Deep-Link Telegram Bind */}
      {deepLinks.tgBindToken && (
        <section className="portal-card p-5 space-y-3 border-accent/40">
          <h3 className="font-semibold text-accent">检测到 Telegram Bot 绑定链接</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="portal-btn-secondary text-xs" onClick={() => void handleBotBindStart()}>
              发送 6 位验证码到 Bot
            </button>
          </div>
          <form onSubmit={handleBotBindVerify} className="flex gap-2">
            <input
              className="portal-input max-w-[180px]"
              placeholder="输入 6 位验证码"
              value={tgBindCode}
              onChange={(e) => setTgBindCode(e.target.value)}
            />
            <button type="submit" className="portal-btn text-xs">
              确认绑定
            </button>
          </form>
        </section>
      )}

      {/* Account info + quick official micro-view triggers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="portal-card p-5 space-y-3">
          <h3 className="font-semibold flex items-center gap-2">
            <Shield className="w-4 h-4 text-accent" />
            账号状态与安全
          </h3>
          <dl className="text-sm space-y-2">
            <div className="flex justify-between">
              <dt className="text-ink-muted">用户名</dt>
              <dd className="font-medium">{profile?.username}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">邮箱绑定</dt>
              <dd>{profile?.hasEmail ? "已绑定" : "未绑定"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Telegram 绑定</dt>
              <dd>{profile?.hasTelegram ? "已绑定" : "未绑定"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">TG 两步登录保护</dt>
              <dd>{security?.effectiveTg2fa ? "已开启" : "未开启"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">活跃登录设备</dt>
              <dd>{sessions.length} 台</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" className="portal-btn-secondary text-xs" onClick={() => onOpenSection("security")}>
              <Shield className="w-3.5 h-3.5" />
              完整安全中心
            </button>
            <button type="button" className="portal-btn-secondary text-xs" onClick={() => onOpenSection("sessions")}>
              <Smartphone className="w-3.5 h-3.5" />
              管理全部设备
            </button>
          </div>
        </section>

        <section className="portal-card p-5 space-y-3">
          <h3 className="font-semibold flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-accent" />
            修改密码
          </h3>
          <form onSubmit={handlePasswordChange} className="space-y-3">
            {profile?.hasPassword && (
              <input
                type="password"
                className="portal-input"
                placeholder="当前密码"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                required
              />
            )}
            <input
              type="password"
              className="portal-input"
              placeholder="新密码（至少 6 位）"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
            />
            <button type="submit" className="portal-btn text-xs">
              保存新密码
            </button>
          </form>
        </section>
      </div>

      {/* Media library preferences */}
      {libraries.length > 0 && (
        <section className="portal-card p-5 space-y-3">
          <h3 className="font-semibold flex items-center gap-2">
            <Layers className="w-4 h-4 text-accent" />
            媒体库显示偏好
          </h3>
          <div className="flex flex-wrap gap-2">
            {libraries.map((lib) => (
              <button
                key={lib.mediaLibraryId}
                type="button"
                className={`px-3 py-1.5 rounded-control text-xs border transition ${
                  lib.hidden
                    ? "border-border text-ink-muted bg-surface-muted opacity-65"
                    : "border-accent/50 text-accent bg-accent/10"
                }`}
                onClick={() => void handleToggleLibrary(lib.mediaLibraryId)}
              >
                {lib.mediaLibraryName} · {lib.hidden ? "已隐藏" : "显示中"}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
