import {
  Activity,
  BarChart3,
  Clock,
  Cloud,
  Command,
  ExternalLink,
  Film,
  LayoutGrid,
  LogOut,
  Moon,
  Play,
  Search,
  Server,
  Shield,
  Smartphone,
  Sun,
  Tv,
  UserCircle2,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BentoThemeMode } from "../hooks";
import type { BentoModuleId } from "./NativeModulePanel";

export type BentoSection =
  | "overview"
  | "clients"
  | "history"
  | "traffic"
  | "invitations"
  | "account"
  | `mod:${BentoModuleId}`;

export interface CommandItem {
  id: string;
  group: "导航" | "原生功能模块" | "快捷操作";
  label: string;
  hint?: string;
  keywords: string;
  icon: React.ReactNode;
  run: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  theme: BentoThemeMode;
  invitationsEnabled: boolean;
  adminConsoleUrl: string;
  onSelectSection: (section: BentoSection) => void;
  onRunPingTest: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export function CommandPalette({
  open,
  onClose,
  theme,
  invitationsEnabled,
  adminConsoleUrl,
  onSelectSection,
  onRunPingTest,
  onToggleTheme,
  onLogout,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items = useMemo<CommandItem[]>(() => {
    const nav: CommandItem[] = [
      { id: "nav-overview", group: "导航", label: "总览 Bento", hint: "Overview", keywords: "overview home dashboard 概览 首页 签到 续期", icon: <LayoutGrid className="w-4 h-4" />, run: () => onSelectSection("overview") },
      { id: "nav-clients", group: "导航", label: "客户端线路与媒体库", hint: "Clients", keywords: "clients servers emby infuse 线路 测速 导入 媒体库", icon: <Server className="w-4 h-4" />, run: () => onSelectSection("clients") },
      { id: "nav-history", group: "导航", label: "观影历史与收藏", hint: "History", keywords: "history favorites watch 观影 历史 收藏 片单", icon: <Clock className="w-4 h-4" />, run: () => onSelectSection("history") },
      { id: "nav-traffic", group: "导航", label: "流量配额明细", hint: "Traffic", keywords: "traffic quota usage bandwidth 流量 配额 统计", icon: <BarChart3 className="w-4 h-4" />, run: () => onSelectSection("traffic") },
      ...(invitationsEnabled
        ? [{ id: "nav-invitations", group: "导航" as const, label: "邀请好友", hint: "Invites", keywords: "invite code friends 邀请 邀请码", icon: <Users className="w-4 h-4" />, run: () => onSelectSection("invitations") }]
        : []),
      { id: "nav-account", group: "导航", label: "账号与安全设置", hint: "Account", keywords: "account security password avatar 2fa 账号 密码 头像 设备 安全", icon: <UserCircle2 className="w-4 h-4" />, run: () => onSelectSection("account") },
    ];

    const modules: CommandItem[] = [
      { id: "mod-player", group: "原生功能模块", label: "启动网页播放器", hint: "Web Player", keywords: "player web video 播放 网页播放器", icon: <Play className="w-4 h-4" />, run: () => onSelectSection("mod:player") },
      { id: "mod-subs", group: "原生功能模块", label: "打开求片与追更订阅", hint: "Subscriptions", keywords: "subscriptions request 追更 求片 订阅 种子", icon: <Film className="w-4 h-4" />, run: () => onSelectSection("mod:subscriptions") },
      { id: "mod-cloud", group: "原生功能模块", label: "管理个人网盘 302", hint: "Cloud 302", keywords: "cloud 302 drive 网盘 115 阿里 夸克", icon: <Cloud className="w-4 h-4" />, run: () => onSelectSection("mod:cloud") },
      { id: "mod-appletv", group: "原生功能模块", label: "Apple TV 线路配对", hint: "Apple TV", keywords: "appletv tv surge loon 配对", icon: <Tv className="w-4 h-4" />, run: () => onSelectSection("mod:appletv") },
      { id: "mod-security", group: "原生功能模块", label: "账号安全中心", hint: "Security", keywords: "security 2fa telegram 安全中心", icon: <Shield className="w-4 h-4" />, run: () => onSelectSection("mod:security") },
      { id: "mod-sessions", group: "原生功能模块", label: "活跃登录设备", hint: "Sessions", keywords: "sessions devices 登录 设备 会话", icon: <Smartphone className="w-4 h-4" />, run: () => onSelectSection("mod:sessions") },
    ];

    const actions: CommandItem[] = [
      { id: "act-ping", group: "快捷操作", label: "执行全线路延迟测速", hint: "Ping Test", keywords: "ping latency speed test 测速 延迟", icon: <Activity className="w-4 h-4" />, run: onRunPingTest },
      { id: "act-theme", group: "快捷操作", label: theme === "light" ? "切换到深色主题" : "切换到浅色主题", hint: "Theme", keywords: "theme light dark mode 深色 浅色 主题 切换", icon: theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />, run: onToggleTheme },
      { id: "act-admin", group: "快捷操作", label: "前往官方管理后台", hint: "/admin/", keywords: "admin console 后台 管理", icon: <ExternalLink className="w-4 h-4" />, run: () => { window.location.href = adminConsoleUrl; } },
      { id: "act-logout", group: "快捷操作", label: "退出当前登录会话", hint: "Sign out", keywords: "logout signout exit 退出 注销", icon: <LogOut className="w-4 h-4" />, run: onLogout },
    ];

    return [...nav, ...modules, ...actions];
  }, [adminConsoleUrl, invitationsEnabled, onLogout, onRunPingTest, onSelectSection, onToggleTheme, theme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        (it.hint?.toLowerCase().includes(q) ?? false) ||
        it.keywords.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const execute = (item: CommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 backdrop-blur-sm p-4 pt-[14vh]"
      role="dialog"
      aria-modal="true"
      aria-label="命令面板"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bento-card w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-hairline px-4 py-3">
          <Search className="w-4 h-4 text-ink-faint shrink-0" />
          <input
            ref={inputRef}
            type="text"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-faint outline-none"
            placeholder="输入命令、页面名称或功能模块…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => (filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length));
              } else if (e.key === "Enter") {
                e.preventDefault();
                execute(filtered[activeIndex]);
              }
            }}
          />
          <span className="bento-kbd">ESC</span>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-faint">未找到匹配的命令或模块</div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              const prevGroup = idx > 0 ? filtered[idx - 1]?.group : null;
              return (
                <div key={item.id}>
                  {item.group !== prevGroup && (
                    <div className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => execute(item)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition ${
                      selected ? "bg-accent text-white" : "text-ink hover:bg-subtle"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={selected ? "text-white" : "text-ink-muted"}>{item.icon}</span>
                      <span className="truncate font-medium">{item.label}</span>
                    </span>
                    {item.hint && (
                      <span
                        className={`text-[11px] font-mono shrink-0 ${
                          selected ? "text-white/80" : "text-ink-faint"
                        }`}
                      >
                        {item.hint}
                      </span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-hairline px-4 py-2 text-[11px] text-ink-faint bg-subtle/50">
          <span className="inline-flex items-center gap-1.5">
            <Command className="w-3 h-3" />
            键盘 ↑↓ 选择 · Enter 执行
          </span>
          <span>⌘K / Ctrl+K 随时唤出</span>
        </div>
      </div>
    </div>
  );
}
