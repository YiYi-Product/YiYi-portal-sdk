import {
  BarChart3,
  Clock,
  Command,
  LayoutGrid,
  LogOut,
  Moon,
  Server,
  Sun,
  UserCircle2,
  Users,
} from "lucide-react";
import type { BentoThemeMode } from "../hooks";
import type { BentoSection } from "./CommandPalette";

export interface BottomDockProps {
  active: BentoSection;
  theme: BentoThemeMode;
  invitationsEnabled: boolean;
  onSelect: (section: BentoSection) => void;
  onOpenCommand: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export function BottomDock({
  active,
  theme,
  invitationsEnabled,
  onSelect,
  onOpenCommand,
  onToggleTheme,
  onLogout,
}: BottomDockProps) {
  const navItems: Array<{ id: BentoSection; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "总览", icon: <LayoutGrid className="w-[18px] h-[18px]" /> },
    { id: "clients", label: "线路", icon: <Server className="w-[18px] h-[18px]" /> },
    { id: "history", label: "观影", icon: <Clock className="w-[18px] h-[18px]" /> },
    { id: "traffic", label: "流量", icon: <BarChart3 className="w-[18px] h-[18px]" /> },
    ...(invitationsEnabled
      ? [{ id: "invitations" as BentoSection, label: "邀请", icon: <Users className="w-[18px] h-[18px]" /> }]
      : []),
    { id: "account", label: "账号", icon: <UserCircle2 className="w-[18px] h-[18px]" /> },
  ];

  return (
    <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
      <nav
        aria-label="底部导航栏"
        className="bento-dock pointer-events-auto flex items-center gap-1 rounded-2xl px-2 py-1.5 max-w-full overflow-x-auto"
      >
        {navItems.map((item) => {
          const isCurrent = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              title={item.label}
              className={`group relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all shrink-0 ${
                isCurrent
                  ? "bg-accent text-white shadow-sm"
                  : "text-ink-muted hover:text-ink hover:bg-subtle hover:-translate-y-0.5"
              }`}
            >
              {item.icon}
              <span className="hidden sm:inline">{item.label}</span>
              {isCurrent && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-accent"
                />
              )}
            </button>
          );
        })}

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-hairline shrink-0" />

        <button
          type="button"
          onClick={onOpenCommand}
          title="命令面板 (⌘K)"
          className="flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle transition shrink-0"
        >
          <Command className="w-4 h-4" />
          <span className="bento-kbd hidden md:inline-flex">⌘K</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="切换深浅主题"
          title={theme === "light" ? "切换到深色" : "切换到浅色"}
          className="flex items-center justify-center rounded-xl p-2 text-ink-muted hover:text-ink hover:bg-subtle transition shrink-0"
        >
          {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onLogout}
          aria-label="退出登录"
          title="退出登录"
          className="flex items-center justify-center rounded-xl p-2 text-ink-muted hover:text-err hover:bg-subtle transition shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </nav>
    </div>
  );
}
