import type { PortalBootstrap } from "@yiyi/portal-sdk";
import {
  BarChart3,
  Clock,
  Cloud,
  Film,
  LayoutDashboard,
  LogOut,
  MonitorPlay,
  Server,
  Shield,
  Smartphone,
  Tv,
  UserCog,
  Users,
} from "lucide-react";
import { useState, type ComponentType } from "react";
import { useAuthSession, usePortalClient } from "../hooks";
import { AccountPage } from "./AccountPage";
import { AppleTvPage } from "./AppleTvPage";
import { ClientsPage } from "./ClientsPage";
import { CloudDrivePage } from "./CloudDrivePage";
import { HistoryPage } from "./HistoryPage";
import { InvitationsPage } from "./InvitationsPage";
import { OverviewPage } from "./OverviewPage";
import { PlayerPage } from "./PlayerPage";
import { SecurityPage } from "./SecurityPage";
import { SessionsPage } from "./SessionsPage";
import { SubscriptionsPage } from "./SubscriptionsPage";
import { TrafficPage } from "./TrafficPage";

type PortalTab =
  | "overview"
  | "player"
  | "subscriptions"
  | "cloud"
  | "appletv"
  | "clients"
  | "history"
  | "traffic"
  | "invitations"
  | "account"
  | "security"
  | "sessions";

interface NavItem {
  id: PortalTab;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "概览与签到", icon: LayoutDashboard },
  { id: "player", label: "网页播放器", icon: MonitorPlay },
  { id: "subscriptions", label: "追更与求片", icon: Film },
  { id: "cloud", label: "个人网盘 302", icon: Cloud },
  { id: "appletv", label: "Apple TV", icon: Tv },
  { id: "clients", label: "客户端线路", icon: Server },
  { id: "history", label: "观影与收藏", icon: Clock },
  { id: "traffic", label: "流量配额", icon: BarChart3 },
  { id: "invitations", label: "邀请好友", icon: Users },
  { id: "account", label: "账号设置", icon: UserCog },
  { id: "security", label: "安全中心", icon: Shield },
  { id: "sessions", label: "登录设备", icon: Smartphone },
];

export interface PortalShellProps {
  bootstrap: PortalBootstrap | null;
}

export function PortalShell({ bootstrap }: PortalShellProps) {
  const client = usePortalClient();
  const { user, logout } = useAuthSession();
  const [tab, setTab] = useState<PortalTab>("overview");
  const [pendingSubQuery, setPendingSubQuery] = useState("");

  const siteName = bootstrap?.branding.systemName || "YiYi Media";
  const logoUrl = bootstrap?.branding.logoUrl ? client.resolveUrl(bootstrap.branding.logoUrl) : null;
  const webPlayerEnabled =
    bootstrap?.branding.webPlayerEnabled !== false && user?.webPlayerEnabled !== false;

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.id === "player" && bootstrap && !bootstrap.branding.webPlayerEnabled) return false;
    return true;
  });

  const renderContent = () => {
    switch (tab) {
      case "overview":
        return <OverviewPage />;
      case "player":
        return (
          <PlayerPage
            webPlayerEnabled={webPlayerEnabled}
            onRequestSubscribe={(query) => {
              setPendingSubQuery(query);
              setTab("subscriptions");
            }}
          />
        );
      case "subscriptions":
        return (
          <SubscriptionsPage
            initialQuery={pendingSubQuery}
            onInitialQueryConsumed={() => setPendingSubQuery("")}
            onOpenPlayer={() => setTab("player")}
          />
        );
      case "cloud":
        return <CloudDrivePage />;
      case "appletv":
        return <AppleTvPage />;
      case "clients":
        return <ClientsPage />;
      case "history":
        return <HistoryPage />;
      case "traffic":
        return <TrafficPage />;
      case "invitations":
        return <InvitationsPage />;
      case "account":
        return <AccountPage onOpenSection={(section) => setTab(section)} />;
      case "security":
        return <SecurityPage onGoAccount={() => setTab("account")} />;
      case "sessions":
        return <SessionsPage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-border bg-surface-elevated p-4 flex flex-col justify-between gap-4">
        <div className="space-y-5">
          <div className="flex items-center gap-2.5 px-2">
            {logoUrl ? (
              <img src={logoUrl} alt={siteName} className="h-8 w-8 object-contain rounded-lg" />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center font-bold">
                {siteName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">{siteName}</div>
              <div className="text-xs text-ink-muted truncate">{user?.username || "Portal User"}</div>
            </div>
          </div>

          <nav className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-control text-sm whitespace-nowrap transition ${
                    active
                      ? "bg-accent text-accent-fg font-semibold"
                      : "text-ink-muted hover:text-ink hover:bg-surface-muted"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          className="portal-btn-secondary w-full text-xs"
          onClick={() => void logout()}
        >
          <LogOut className="w-3.5 h-3.5" />
          退出登录
        </button>
      </aside>

      {/* Main viewport */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        {renderContent()}
      </main>
    </div>
  );
}
