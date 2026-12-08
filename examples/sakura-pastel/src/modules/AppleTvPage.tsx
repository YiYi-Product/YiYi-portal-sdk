import type { AppleTvModuleFormat } from "@yiyi/portal-sdk";
import { Check, Copy, Loader2, Plus, RefreshCw, Trash2, Tv } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAppleTv } from "@yiyi/portal-sdk/react";

const MODULE_FORMATS: Array<{ id: AppleTvModuleFormat; label: string; app: string }> = [
  { id: "sgmodule", label: "Surge (.sgmodule)", app: "Surge" },
  { id: "plugin", label: "Loon (.plugin)", app: "Loon" },
  { id: "srmodule", label: "Shadowrocket (.srmodule)", app: "Shadowrocket" },
  { id: "stoverride", label: "Stash (.stoverride)", app: "Stash" },
];

export function AppleTvPage() {
  const {
    available,
    lines,
    installations,
    lastIssued,
    loading,
    submitting,
    error,
    reload,
    issueModule,
    revokeInstallation,
    buildModuleUrl,
  } = useAppleTv();

  const [label, setLabel] = useState("");
  const [lineId, setLineId] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      setNotice("复制失败，请手动选中链接复制。");
    }
  };

  const handleIssue = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const chosenLineId = lineId || lines[0]?.id;
    const res = await issueModule({
      label: label.trim() || undefined,
      lineId: chosenLineId || undefined,
    });
    if (res) {
      setLabel("");
      setNotice(`已为「${res.label}」签发 Apple TV 代理模块，请复制下方链接导入代理客户端。`);
    }
  };

  const handleRevoke = async (installationId: number, deviceLabel: string) => {
    setNotice(null);
    const ok = await revokeInstallation(installationId);
    if (ok) setNotice(`已撤销设备「${deviceLabel}」的 Apple TV 配对模块。`);
  };

  if (loading && available === null) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        检查 Apple TV 播放支持状态...
      </div>
    );
  }

  if (available === false) {
    return (
      <div className="portal-card p-8 text-center space-y-2" data-testid="native-appletv-unavailable">
        <Tv className="w-8 h-8 mx-auto text-ink-muted" />
        <h2 className="text-lg font-semibold">当前站点尚未开启 Apple TV 播放支持</h2>
        <p className="text-sm text-ink-muted">请联系站点管理员在后台系统配置中启用 Apple TV 模块。</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="native-appletv-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Tv className="w-5 h-5 text-accent" />
            Apple TV 线路配对
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            为 Apple TV 生成专属 Surge / Loon / Shadowrocket / Stash 代理模块链接，并管理已绑定终端。
          </p>
        </div>
        <button type="button" className="portal-btn-secondary text-xs" onClick={() => void reload()} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          刷新
        </button>
      </div>

      {notice && (
        <div className="rounded-control border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-control border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error.message}
        </div>
      )}

      <section className="portal-card p-5 space-y-4">
        <h2 className="font-semibold text-sm">签发新的配对模块</h2>
        <form onSubmit={handleIssue} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-ink-muted mb-1">选择播放线路</label>
            <select
              className="portal-input"
              value={lineId || lines[0]?.id || ""}
              onChange={(e) => setLineId(e.target.value)}
            >
              {lines.length === 0 ? (
                <option value="">默认线路</option>
              ) : (
                lines.map((line) => (
                  <option key={line.id} value={line.id}>
                    {line.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs text-ink-muted mb-1">设备备注（选填）</label>
            <input
              type="text"
              className="portal-input"
              placeholder="例如：客厅 Apple TV 4K"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <button type="submit" className="portal-btn w-full text-xs" disabled={submitting}>
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              生成配对模块
            </button>
          </div>
        </form>

        {lastIssued && (
          <div className="rounded-control border border-accent/40 bg-accent/5 p-4 space-y-3">
            <div className="text-xs font-semibold text-accent">
              最新签发模块（{lastIssued.label}）— 仅展示一次，请立即复制到对应客户端：
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MODULE_FORMATS.map((fmt) => {
                const url = buildModuleUrl(lastIssued.base, lastIssued.token, fmt.id);
                const key = `${lastIssued.installationId}:${fmt.id}`;
                return (
                  <div
                    key={fmt.id}
                    className="rounded-control border border-border bg-surface-elevated p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium">{fmt.label}</div>
                      <div className="text-[11px] text-ink-muted truncate font-mono">{url}</div>
                    </div>
                    <button
                      type="button"
                      className="portal-btn-secondary text-xs shrink-0 px-2.5 py-1"
                      onClick={() => void handleCopy(key, url)}
                    >
                      {copiedKey === key ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === key ? "已复制" : "复制"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="portal-card p-5 space-y-3">
        <h2 className="font-semibold text-sm">已配对的 Apple TV 设备 ({installations.length})</h2>
        {installations.length === 0 ? (
          <p className="text-sm text-ink-muted py-4 text-center">尚未绑定任何 Apple TV 设备。</p>
        ) : (
          <div className="space-y-2">
            {installations.map((inst) => (
              <div
                key={inst.installationId}
                className="rounded-control border border-border bg-surface-muted/40 p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-medium">{inst.label || `设备 #${inst.installationId}`}</div>
                  <div className="text-xs text-ink-muted flex flex-wrap gap-3">
                    <span>绑定时间：{inst.boundAt ? new Date(inst.boundAt).toLocaleString("zh-CN") : "待首次连接"}</span>
                    <span>最近活跃：{inst.lastSeenAt ? new Date(inst.lastSeenAt).toLocaleString("zh-CN") : "—"}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="portal-btn-secondary text-xs border-danger/40 text-danger"
                  disabled={submitting}
                  onClick={() => void handleRevoke(inst.installationId, inst.label || `#${inst.installationId}`)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  撤销授权
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
