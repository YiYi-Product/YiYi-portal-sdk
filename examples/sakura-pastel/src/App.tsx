import type { PortalBootstrap, PortalClient } from "@yiyi/portal-sdk";
import {
  BarChart3,
  ExternalLink,
  HeartHandshake,
  Home,
  Loader2,
  LogOut,
  Sparkles,
  UserCircle2,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { QuickConnectDrawer } from "./components/QuickConnectDrawer";
import { SakuraBackdrop, SakuraBlossomIcon } from "./components/SakuraBackdrop";
import { SakuraNativeModulePanel, type SakuraModuleId } from "./components/SakuraNativeModulePanel";
import {
  PortalProvider,
  useAuthSession,
  useClients,
  useDeepLinks,
  usePortalBootstrap,
  usePortalClient,
} from "./hooks";
import { SakuraAccountView } from "./pages/SakuraAccountView";
import { SakuraAuthPage } from "./pages/SakuraAuthPage";
import { SakuraGalleryView } from "./pages/SakuraGalleryView";
import { SakuraOverviewView } from "./pages/SakuraOverviewView";
import { SakuraInvitationsView, SakuraTrafficView } from "./pages/SakuraTrafficInvites";
import { IS_MOCK_MODE, portalClient, resolveAdminConsoleUrl } from "./sdk/client";

type SakuraTab = "overview" | "gallery" | "traffic" | "invitations" | "account" | `mod:${SakuraModuleId}`;

function SakuraShell({ bootstrap }: { bootstrap: PortalBootstrap | null }) {
  const client = usePortalClient();
  const { logout } = useAuthSession();
  const clientsState = useClients();

  const [tab, setTab] = useState<SakuraTab>("overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [probing, setProbing] = useState(false);

  const siteName = bootstrap?.branding.systemName || "Sakura AniClub";
  const logoUrl = bootstrap?.branding.logoUrl ? client.resolveUrl(bootstrap.branding.logoUrl) : null;
  const adminConsoleUrl = resolveAdminConsoleUrl(client);

  const runProbe = useCallback(async () => {
    setProbing(true);
    try {
      await clientsState.probeLatencies();
    } finally {
      setProbing(false);
    }
  }, [clientsState]);

  const activeModule: SakuraModuleId | null = tab.startsWith("mod:")
    ? (tab.slice("mod:".length) as SakuraModuleId)
    : null;

  const navTabs: Array<{ id: SakuraTab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "首页花园", icon: <Home className="w-3.5 h-3.5" /> },
    { id: "gallery", label: "追番片单", icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: "traffic", label: "流量气泡", icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: "invitations", label: "邀请好友", icon: <HeartHandshake className="w-3.5 h-3.5" /> },
    { id: "account", label: "个人小屋", icon: <UserCircle2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="min-h-screen relative pb-12">
      <SakuraBackdrop />

      {/* Warm Pill-Tab Top Navigation */}
      <header className="sticky top-0 z-30 pt-3 px-4">
        <div className="max-w-5xl mx-auto sakura-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTab("overview")}
            className="flex items-center gap-2.5 shrink-0"
          >
            {logoUrl ? (
              <img src={logoUrl} alt={siteName} className="h-8 w-8 rounded-full object-contain" />
            ) : (
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-sakura-500 to-wisteria-500 text-white flex items-center justify-center shadow-sm">
                <SakuraBlossomIcon className="w-5 h-5" />
              </span>
            )}
            <span className="font-bold text-sm text-ink">{siteName}</span>
            {IS_MOCK_MODE && (
              <span className="rounded-full bg-sakura-100 text-sakura-600 px-2 py-0.5 text-[10px] font-bold">MOCK</span>
            )}
          </button>

          <nav aria-label="主导航" className="flex items-center gap-1 overflow-x-auto py-0.5 order-3 lg:order-2 w-full lg:w-auto">
            {navTabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                    active
                      ? "bg-gradient-to-r from-sakura-500 to-wisteria-500 text-white shadow-sm"
                      : "text-ink-muted hover:text-sakura-600 hover:bg-sakura-50"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 order-2 lg:order-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="sakura-btn py-1.5 px-3.5 text-xs"
            >
              <Zap className="w-3.5 h-3.5" />
              快速连接
            </button>
            <a
              href={adminConsoleUrl}
              className="hidden sm:inline-flex sakura-btn-soft py-1.5 px-3 text-xs"
              title="官方管理后台"
            >
              后台
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="退出登录"
              title="退出登录"
              className="sakura-btn-soft p-2 text-ink-muted hover:text-rose-600"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4 pt-6">
        {tab === "overview" && (
          <SakuraOverviewView
            bootstrap={bootstrap}
            onOpenConnectDrawer={() => setDrawerOpen(true)}
            onOpenModule={(mod) => setTab(`mod:${mod}`)}
          />
        )}
        {tab === "gallery" && <SakuraGalleryView />}
        {tab === "traffic" && <SakuraTrafficView />}
        {tab === "invitations" && <SakuraInvitationsView bootstrap={bootstrap} />}
        {tab === "account" && <SakuraAccountView onOpenModule={(mod) => setTab(`mod:${mod}`)} />}
        {activeModule && (
          <SakuraNativeModulePanel
            module={activeModule}
            bootstrap={bootstrap}
            onExit={() => setTab("overview")}
            onSwitchModule={(mod) => setTab(`mod:${mod}`)}
            onGoAccount={() => setTab("account")}
          />
        )}
      </main>

      <QuickConnectDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        embyConfig={clientsState.embyConfig}
        importApps={clientsState.importApps}
        latencies={clientsState.latencies}
        probing={probing}
        onProbe={() => void runProbe()}
        buildSafeImportUrl={clientsState.buildSafeImportUrl}
      />
    </div>
  );
}

function SakuraRouter() {
  const { data: bootstrap, loading: bootLoading } = usePortalBootstrap();
  const { authenticated, verifySession } = useAuthSession();
  const deepLinks = useDeepLinks();

  const [publicRoute, setPublicRoute] = useState<"login" | "register" | "forgot-password">(() =>
    deepLinks.inviteCode ? "register" : "login",
  );

  useEffect(() => {
    if (bootstrap?.branding.systemName) {
      document.title = bootstrap.branding.systemName;
    }
  }, [bootstrap?.branding.systemName]);

  useEffect(() => {
    if (authenticated) void verifySession();
  }, [authenticated, verifySession]);

  if (bootLoading && !bootstrap) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-ink-muted">
        <Loader2 className="w-5 h-5 animate-spin text-sakura-500" />
        樱花花园加载中…
      </div>
    );
  }

  if (authenticated) {
    return <SakuraShell bootstrap={bootstrap} />;
  }

  return (
    <SakuraAuthPage
      bootstrap={bootstrap}
      route={publicRoute}
      onRouteChange={setPublicRoute}
      onAuthenticated={() => setPublicRoute("login")}
    />
  );
}

export function App({ client = portalClient }: { client?: PortalClient }) {
  return (
    <PortalProvider client={client}>
      <SakuraRouter />
    </PortalProvider>
  );
}

export default App;
