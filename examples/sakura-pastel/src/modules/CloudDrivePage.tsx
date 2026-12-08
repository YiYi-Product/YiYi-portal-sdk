import {
  personalSelectableAuthModes,
  pickDeclaredSecrets,
  resolveFieldOptions,
  resolvePersonalQrAuth,
  resolveSecretFields,
  type CloudDirectoryEntry,
  type CloudQrAuthStartResponse,
  type MyDriverAccountView,
  type PersonalQrAuthKind,
} from "@yiyi/portal-sdk";
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  FolderOpen,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useCloudPool } from "@yiyi/portal-sdk/react";

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "未知";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

export function CloudDrivePage() {
  const {
    groups,
    drivers,
    redirectDriverIds,
    issues,
    loading,
    busy,
    error,
    reload,
    createAccount,
    updateAccount,
    checkAccount,
    enableAccount,
    disableAccount,
    deleteAccount,
    listDirectories,
    enablePersonalPlayback,
    startQrAuth,
    pollQrAuth,
    cancelQrAuth,
    sendGuangyaSms,
    verifyGuangyaSms,
  } = useCloudPool();

  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // Add account panel state
  const [addOpen, setAddOpen] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [selectedAuthMode, setSelectedAuthMode] = useState("");
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [accountName, setAccountName] = useState("");
  const [authTab, setAuthTab] = useState<"qr" | "sms" | "manual">("manual");

  // QR auth state
  const [qrSession, setQrSession] = useState<{ kind: PersonalQrAuthKind; data: CloudQrAuthStartResponse } | null>(null);
  const [qrImageDataUrl, setQrImageDataUrl] = useState<string | null>(null);
  const [qrStatusText, setQrStatusText] = useState("");
  const qrPollTimerRef = useRef<number | null>(null);

  // Guangya SMS state
  const [smsPhone, setSmsPhone] = useState("");
  const [smsSessionId, setSmsSessionId] = useState<string | null>(null);
  const [smsCode, setSmsCode] = useState("");

  // Directory picker state
  const [dirTarget, setDirTarget] = useState<MyDriverAccountView | null>(null);
  const [dirPath, setDirPath] = useState("/");
  const [dirEntries, setDirEntries] = useState<CloudDirectoryEntry[]>([]);
  const [dirLoading, setDirLoading] = useState(false);
  const [manualRootId, setManualRootId] = useState("");

  const selectedDriver = useMemo(
    () => drivers.find((d) => d.driverId === selectedDriverId) ?? null,
    [drivers, selectedDriverId],
  );

  const selectableModes = useMemo(() => {
    if (!selectedDriver) return [];
    const allowed = personalSelectableAuthModes(selectedDriver);
    return selectedDriver.authModes.filter((m) => allowed.includes(m.mode));
  }, [selectedDriver]);

  const activeAuthModeDesc = useMemo(
    () => selectableModes.find((m) => m.mode === selectedAuthMode) ?? null,
    [selectableModes, selectedAuthMode],
  );

  const secretFields = useMemo(
    () => resolveSecretFields(selectedDriver, selectedAuthMode, activeAuthModeDesc?.secretFields ?? []),
    [selectedDriver, selectedAuthMode, activeAuthModeDesc],
  );

  const qrDescriptor = useMemo(
    () => resolvePersonalQrAuth(selectedDriverId, selectedAuthMode),
    [selectedDriverId, selectedAuthMode],
  );

  const stopQrPolling = (cancelRemote = false) => {
    if (qrPollTimerRef.current !== null) {
      window.clearInterval(qrPollTimerRef.current);
      qrPollTimerRef.current = null;
    }
    if (cancelRemote && qrSession) {
      void cancelQrAuth(qrSession.kind, qrSession.data.sessionId).catch(() => {});
    }
    setQrSession(null);
    setQrImageDataUrl(null);
  };

  useEffect(() => {
    return () => {
      if (qrPollTimerRef.current !== null) window.clearInterval(qrPollTimerRef.current);
    };
  }, []);

  const openAddPanel = (presetDriverId?: string) => {
    stopQrPolling(true);
    const chosen =
      (presetDriverId ? drivers.find((d) => d.driverId === presetDriverId) : null) ??
      drivers.find((d) => personalSelectableAuthModes(d).length > 0) ??
      drivers[0] ??
      null;
    const nextDriverId = chosen?.driverId ?? "";
    const nextMode = chosen ? personalSelectableAuthModes(chosen)[0] ?? "" : "";
    setSelectedDriverId(nextDriverId);
    setSelectedAuthMode(nextMode);
    setSecrets({});
    setAccountName("");
    setQrStatusText("");
    setSmsPhone("");
    setSmsSessionId(null);
    setSmsCode("");
    setAuthTab(resolvePersonalQrAuth(nextDriverId, nextMode) ? "qr" : "manual");
    setAddOpen(true);
    setLocalError(null);
  };

  const handleStartQr = async () => {
    if (!qrDescriptor) return;
    stopQrPolling(true);
    setLocalError(null);
    setQrStatusText("正在获取授权二维码...");
    try {
      const payload: Record<string, unknown> = {};
      if (qrDescriptor.kind === "ONE_ONE_FIVE_DEVICE" && secrets.clientId?.trim()) {
        payload.clientId = secrets.clientId.trim();
      }
      if (qrDescriptor.kind === "BAIDU_OAUTH_DEVICE") {
        payload.clientId = secrets.clientId?.trim() ?? "";
        payload.clientSecret = secrets.clientSecret?.trim() ?? "";
      }
      const started = await startQrAuth(qrDescriptor.kind, payload);
      setQrSession({ kind: qrDescriptor.kind, data: started });
      if (started.qrContent) {
        const dataUrl = await QRCode.toDataURL(started.qrContent, { width: 200, margin: 1 });
        setQrImageDataUrl(dataUrl);
      } else if (started.qrcodeUrl || started.qrImageUrl) {
        setQrImageDataUrl(started.qrcodeUrl ?? started.qrImageUrl ?? null);
      }
      setQrStatusText("请使用对应网盘 App 扫码并在手机端确认...");

      const intervalMs = Math.max(2000, started.pollIntervalMs ?? 2500);
      qrPollTimerRef.current = window.setInterval(() => {
        void pollQrAuth(qrDescriptor.kind, started.sessionId)
          .then((res) => {
            if (res.status === "scanned") {
              setQrStatusText("已扫码，请在手机端点击确认授权...");
            } else if (res.status === "confirmed") {
              stopQrPolling(false);
              const declared = activeAuthModeDesc?.secretFields ?? [];
              const extracted = pickDeclaredSecrets(res.credentials ?? {}, declared);
              setSecrets((prev) => ({ ...prev, ...extracted }));
              setQrStatusText(
                `扫码授权成功${res.accountLabel ? `（${res.accountLabel}）` : ""}，凭据已填入表单，请点击下方提交保存。`,
              );
            } else if (res.status === "expired" || res.status === "failed") {
              stopQrPolling(false);
              setQrStatusText(res.message || "二维码已过期或授权失败，请重新发起。");
            }
          })
          .catch((err) => {
            stopQrPolling(false);
            setLocalError(err instanceof Error ? err.message : "轮询扫码状态失败");
          });
      }, intervalMs);
    } catch (err) {
      setQrStatusText("");
      setLocalError(err instanceof Error ? err.message : "发起扫码授权失败");
    }
  };

  const handleSendSms = async () => {
    setLocalError(null);
    if (!smsPhone.trim()) {
      setLocalError("请输入手机号");
      return;
    }
    try {
      const res = await sendGuangyaSms(smsPhone.trim(), secrets.clientId?.trim() ?? "");
      setSmsSessionId(res.sessionId);
      setNotice(`验证码已发送至 ${res.maskedPhone ?? smsPhone}`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "发送短信验证码失败");
    }
  };

  const handleVerifySms = async () => {
    if (!smsSessionId || !smsCode.trim()) return;
    setLocalError(null);
    try {
      const res = await verifyGuangyaSms(smsSessionId, smsCode.trim());
      if (res.status === "confirmed" && res.credentials) {
        const extracted = pickDeclaredSecrets(
          res.credentials as Record<string, string | undefined>,
          activeAuthModeDesc?.secretFields ?? [],
        );
        setSecrets((prev) => ({ ...prev, ...extracted }));
        setSmsSessionId(null);
        setSmsCode("");
        setNotice("短信验证成功，凭据已填入表单，请点击下方提交保存。");
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "短信验证码校验失败");
    }
  };

  const handleSubmitAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDriverId || !selectedAuthMode) return;
    setLocalError(null);
    setNotice(null);
    const cleanedSecrets: Record<string, string> = {};
    for (const [k, v] of Object.entries(secrets)) {
      if (v.trim()) cleanedSecrets[k] = v.trim();
    }
    const created = await createAccount(selectedDriverId, {
      authMode: selectedAuthMode,
      secrets: cleanedSecrets,
      externalAccountName: accountName.trim() || undefined,
    });
    if (created) {
      stopQrPolling(false);
      if (selectedDriverId === "ONE_ONE_FIVE") {
        await enablePersonalPlayback().catch(() => {});
      }
      setAddOpen(false);
      setNotice(`账号「${created.accountMask}」已添加成功。`);
      void openDirectoryPicker(created);
    }
  };

  const openDirectoryPicker = async (account: MyDriverAccountView, nextPath = "/") => {
    setDirTarget(account);
    setDirPath(nextPath);
    setManualRootId(account.targetRootId ?? "");
    setDirLoading(true);
    setLocalError(null);
    try {
      const list = await listDirectories(account.driverId, account.assetId, nextPath);
      setDirEntries(list);
    } catch (err) {
      setDirEntries([]);
      setLocalError(err instanceof Error ? err.message : "无法列出目录，可手工填写目标目录 ID");
    } finally {
      setDirLoading(false);
    }
  };

  const handleSaveDirectory = async (rootId: string, rootPath?: string) => {
    if (!dirTarget || !rootId.trim()) return;
    const updated = await updateAccount(dirTarget.driverId, dirTarget.assetId, {
      mode: "keep",
      targetRootId: rootId.trim(),
      targetRootPath: rootPath,
    });
    if (updated) {
      setDirTarget(null);
      setNotice(`已更新「${updated.accountMask}」的缓存目录设置。`);
    }
  };

  const handleDelete = async (account: MyDriverAccountView) => {
    const confirmed = window.confirm(
      `确认删除网盘账号「${account.accountMask}」？\n删除后不再参与播放与转存，但不会删除网盘里已保存的文件。已签发的 302 直连地址在自然失效前仍可能被访问。`,
    );
    if (!confirmed) return;
    const ok = await deleteAccount(account.driverId, account.assetId);
    if (ok) setNotice(`已删除账号「${account.accountMask}」。`);
  };

  if (loading && groups.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载个人网盘账号清单...
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="native-cloud-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Cloud className="w-5 h-5 text-accent" />
            个人网盘 302 绑定
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            扫码授权或管理个人网盘账号、设置缓存目标目录与受控检测（凭据仅提交给服务端，不在前端回显或缓存）。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="portal-btn-secondary text-xs" onClick={() => void reload()} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            刷新
          </button>
          <button type="button" className="portal-btn text-xs" onClick={() => openAddPanel()}>
            <Plus className="w-3.5 h-3.5" />
            添加网盘账号
          </button>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="rounded-control border border-warning/40 bg-warning/10 p-4 space-y-1.5">
          <div className="text-xs font-semibold text-warning flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            近期播放异常提示
          </div>
          {issues.map((issue, idx) => (
            <div key={idx} className="text-xs text-ink">
              {issue.driverId ? `[${issue.driverId}] ` : ""}
              {issue.message}
            </div>
          ))}
        </div>
      )}

      {notice && (
        <div className="rounded-control border border-success/40 bg-success/10 px-4 py-3 text-sm text-success flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {(error || localError) && (
        <div className="rounded-control border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {localError ?? error?.message}
        </div>
      )}

      {/* Add Account Form */}
      {addOpen && (
        <section className="portal-card p-5 space-y-4 border-accent/40">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">添加个人网盘账号</h2>
            <button
              type="button"
              className="portal-btn-secondary text-xs"
              onClick={() => {
                stopQrPolling(true);
                setAddOpen(false);
              }}
            >
              取消
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-ink-muted mb-1">选择网盘</label>
              <select
                className="portal-input"
                value={selectedDriverId}
                onChange={(e) => {
                  stopQrPolling(true);
                  const nextId = e.target.value;
                  const drv = drivers.find((d) => d.driverId === nextId);
                  const nextMode = drv ? personalSelectableAuthModes(drv)[0] ?? "" : "";
                  setSelectedDriverId(nextId);
                  setSelectedAuthMode(nextMode);
                  setSecrets({});
                  setAuthTab(resolvePersonalQrAuth(nextId, nextMode) ? "qr" : "manual");
                }}
              >
                {drivers.map((d) => (
                  <option key={d.driverId} value={d.driverId}>
                    {d.displayName || d.driverId}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">认证方式</label>
              <select
                className="portal-input"
                value={selectedAuthMode}
                onChange={(e) => {
                  stopQrPolling(true);
                  const nextMode = e.target.value;
                  setSelectedAuthMode(nextMode);
                  setSecrets({});
                  setAuthTab(resolvePersonalQrAuth(selectedDriverId, nextMode) ? "qr" : "manual");
                }}
              >
                {selectableModes.map((m) => (
                  <option key={m.mode} value={m.mode}>
                    {m.displayName || m.mode}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Auth tab selector */}
          <div className="flex flex-wrap gap-2">
            {qrDescriptor && (
              <button
                type="button"
                className={`px-3 py-1.5 rounded-control text-xs font-medium ${
                  authTab === "qr" ? "bg-accent text-accent-fg" : "bg-surface-muted text-ink-muted"
                }`}
                onClick={() => setAuthTab("qr")}
              >
                <QrCode className="w-3.5 h-3.5 inline mr-1" />
                扫码授权
              </button>
            )}
            {selectedDriverId === "GUANGYA" && (
              <button
                type="button"
                className={`px-3 py-1.5 rounded-control text-xs font-medium ${
                  authTab === "sms" ? "bg-accent text-accent-fg" : "bg-surface-muted text-ink-muted"
                }`}
                onClick={() => setAuthTab("sms")}
              >
                短信验证码
              </button>
            )}
            <button
              type="button"
              className={`px-3 py-1.5 rounded-control text-xs font-medium ${
                authTab === "manual" ? "bg-accent text-accent-fg" : "bg-surface-muted text-ink-muted"
              }`}
              onClick={() => setAuthTab("manual")}
            >
              粘贴/填写凭据
            </button>
          </div>

          {authTab === "qr" && qrDescriptor && (
            <div className="rounded-control border border-border bg-surface-muted/40 p-4 space-y-3">
              <div className="text-xs font-semibold">{qrDescriptor.title}</div>
              <p className="text-xs text-ink-muted">{qrDescriptor.description}</p>
              <button type="button" className="portal-btn-secondary text-xs" onClick={() => void handleStartQr()}>
                <QrCode className="w-3.5 h-3.5" />
                {qrSession ? "重新获取二维码" : "获取授权二维码"}
              </button>
              {qrImageDataUrl && (
                <div className="flex flex-col items-start gap-2">
                  <img
                    src={qrImageDataUrl}
                    alt="网盘授权二维码"
                    className="w-44 h-44 rounded-lg bg-white p-2 border border-border"
                  />
                  {qrSession?.data.userCode && (
                    <div className="text-xs">
                      设备短码：<code className="font-mono font-bold text-accent">{qrSession.data.userCode}</code>
                    </div>
                  )}
                </div>
              )}
              {qrStatusText && <div className="text-xs text-accent">{qrStatusText}</div>}
            </div>
          )}

          {authTab === "sms" && selectedDriverId === "GUANGYA" && (
            <div className="rounded-control border border-border bg-surface-muted/40 p-4 space-y-3">
              <div className="flex gap-2">
                <input
                  className="portal-input flex-1"
                  placeholder="输入光鸭绑定手机号"
                  value={smsPhone}
                  onChange={(e) => setSmsPhone(e.target.value)}
                />
                <button type="button" className="portal-btn-secondary text-xs shrink-0" onClick={() => void handleSendSms()}>
                  发送验证码
                </button>
              </div>
              {smsSessionId && (
                <div className="flex gap-2">
                  <input
                    className="portal-input flex-1"
                    placeholder="输入短信验证码"
                    value={smsCode}
                    onChange={(e) => setSmsCode(e.target.value)}
                  />
                  <button type="button" className="portal-btn text-xs shrink-0" onClick={() => void handleVerifySms()}>
                    校验换取凭据
                  </button>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmitAccount} className="space-y-3">
            {secretFields.map((field) => {
              const opts = resolveFieldOptions(field);
              return (
                <div key={field.key}>
                  <label className="block text-xs text-ink-muted mb-1">
                    {field.label} {field.required ? "*" : ""}
                  </label>
                  {field.type === "COMBO" && opts.length > 0 ? (
                    <div className="space-y-1.5">
                      <select
                        className="portal-input"
                        value={opts.some((o) => o.value === (secrets[field.key] ?? "")) ? secrets[field.key] : ""}
                        onChange={(e) => setSecrets((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      >
                        <option value="">选择预设或下方手填</option>
                        {opts.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label} ({o.value})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        className="portal-input"
                        placeholder={field.placeholder || field.key}
                        value={secrets[field.key] ?? ""}
                        onChange={(e) => setSecrets((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      />
                    </div>
                  ) : (
                    <input
                      type={field.secret ? "password" : "text"}
                      className="portal-input"
                      placeholder={field.placeholder || field.label}
                      value={secrets[field.key] ?? ""}
                      onChange={(e) => setSecrets((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      required={field.required}
                    />
                  )}
                  {field.help && <p className="text-[11px] text-ink-muted mt-1">{field.help}</p>}
                </div>
              );
            })}
            <div>
              <label className="block text-xs text-ink-muted mb-1">账号备注名（选填）</label>
              <input
                className="portal-input"
                placeholder="例如：我的主力 115"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
              />
            </div>
            <button type="submit" className="portal-btn text-xs" disabled={busy || !selectedAuthMode}>
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              提交并验证账号
            </button>
          </form>
        </section>
      )}

      {/* Directory Picker */}
      {dirTarget && (
        <section className="portal-card p-5 space-y-3 border-accent/40">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-accent" />
              选择目标缓存目录 · {dirTarget.accountMask}（当前路径：{dirPath}）
            </h3>
            <button type="button" className="portal-btn-secondary text-xs" onClick={() => setDirTarget(null)}>
              关闭
            </button>
          </div>
          {dirLoading ? (
            <div className="flex items-center gap-2 text-xs text-ink-muted py-3">
              <Loader2 className="w-4 h-4 animate-spin" />
              读取目录列表...
            </div>
          ) : dirEntries.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-auto">
              {dirEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-control border border-border bg-surface-muted/40 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <button
                    type="button"
                    className="truncate text-left hover:text-accent"
                    onClick={() => void openDirectoryPicker(dirTarget, entry.path || entry.id)}
                  >
                    📁 {entry.name}
                  </button>
                  <button
                    type="button"
                    className="portal-btn-secondary text-[11px] px-2 py-1 shrink-0"
                    onClick={() => void handleSaveDirectory(entry.id, entry.path)}
                  >
                    选定
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">该目录下无子目录，或驱动不支持在线浏览；可直接手填目录 ID：</p>
          )}
          <div className="flex gap-2">
            <input
              className="portal-input flex-1"
              placeholder="目标目录 ID（如 0 表示根目录）"
              value={manualRootId}
              onChange={(e) => setManualRootId(e.target.value)}
            />
            <button
              type="button"
              className="portal-btn text-xs shrink-0"
              disabled={busy || !manualRootId.trim()}
              onClick={() => void handleSaveDirectory(manualRootId)}
            >
              保存目录 ID
            </button>
          </div>
        </section>
      )}

      {/* Driver account groups */}
      {groups.length === 0 ? (
        <div className="portal-card p-8 text-center text-sm text-ink-muted">
          尚未绑定任何个人网盘账号，点击右上角「添加网盘账号」开始绑定。
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const redirectEnabled =
              redirectDriverIds != null && redirectDriverIds.includes(group.driverId);
            return (
              <section key={group.driverId} className="portal-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-base">{group.driverName}</h2>
                    {redirectDriverIds != null && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] ${
                          redirectEnabled
                            ? "bg-success/15 text-success"
                            : "bg-surface-muted text-ink-muted"
                        }`}
                      >
                        {redirectEnabled ? "已开通 302 直连" : "仅节点代理"}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="portal-btn-secondary text-xs"
                    onClick={() => openAddPanel(group.driverId)}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    添加此网盘账号
                  </button>
                </div>

                {group.accounts.length === 0 ? (
                  <p className="text-xs text-ink-muted py-2">该网盘下暂无已绑定账号。</p>
                ) : (
                  <div className="space-y-2.5">
                    {group.accounts.map((acc) => (
                      <div
                        key={acc.assetId}
                        className="rounded-control border border-border bg-surface-muted/35 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm">{acc.accountMask}</span>
                            {acc.accountName && (
                              <span className="text-xs text-ink-muted">({acc.accountName})</span>
                            )}
                            {acc.isMyDefault && (
                              <span className="rounded-full bg-accent/15 text-accent px-2 py-0.5 text-[11px]">
                                我播放时优先用它
                              </span>
                            )}
                            {acc.shared && (
                              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-ink-muted">
                                共享给其他人用
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] ${
                                acc.status === "VALID"
                                  ? "bg-success/15 text-success"
                                  : acc.status === "DISABLED"
                                    ? "bg-surface-muted text-ink-muted"
                                    : "bg-warning/15 text-warning"
                              }`}
                            >
                              {acc.statusText || acc.status || "状态未知"}
                            </span>
                          </div>
                          <div className="text-xs text-ink-muted flex flex-wrap gap-x-4 gap-y-1">
                            <span>可用空间：{formatBytes(acc.availableBytes)}</span>
                            <span>目录：{acc.targetRootName || acc.targetRootId || "未选择"}</span>
                            {acc.savedFileCount != null && <span>已保存：{acc.savedFileCount} 个文件</span>}
                            {acc.activeSessions != null && <span>活跃会话：{acc.activeSessions}</span>}
                          </div>
                          {acc.lastCheckMessage && (
                            <div className="text-[11px] text-ink-muted">检测说明：{acc.lastCheckMessage}</div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5 shrink-0">
                          <button
                            type="button"
                            className="portal-btn-secondary text-xs px-2.5 py-1.5"
                            disabled={busy}
                            onClick={() => void openDirectoryPicker(acc)}
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            目录
                          </button>
                          <button
                            type="button"
                            className="portal-btn-secondary text-xs px-2.5 py-1.5"
                            disabled={busy}
                            onClick={() =>
                              void checkAccount(acc.driverId, acc.assetId).then(() =>
                                setNotice(`已完成「${acc.accountMask}」受控检测。`),
                              )
                            }
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            检测
                          </button>
                          {acc.status === "DISABLED" ? (
                            <button
                              type="button"
                              className="portal-btn-secondary text-xs px-2.5 py-1.5"
                              disabled={busy}
                              onClick={() => void enableAccount(acc.driverId, acc.assetId)}
                            >
                              启用
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="portal-btn-secondary text-xs px-2.5 py-1.5"
                              disabled={busy}
                              onClick={() => void disableAccount(acc.driverId, acc.assetId)}
                            >
                              停用
                            </button>
                          )}
                          <button
                            type="button"
                            className="portal-btn-secondary text-xs px-2.5 py-1.5 border-danger/40 text-danger"
                            disabled={busy}
                            onClick={() => void handleDelete(acc)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            删除
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
