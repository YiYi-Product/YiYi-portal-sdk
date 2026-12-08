import type { PortalBootstrap, PortalClient } from "@yiyi/portal-sdk";
import { Command, ExternalLink, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { BottomDock } from "./components/BottomDock";
import { CommandPalette, type BentoSection } from "./components/CommandPalette";
import { NativeModulePanel, type BentoModuleId } from "./components/NativeModulePanel";
import {
  PortalProvider,
  useAuthSession,
  useBentoTheme,
  useClients,
  useDeepLinks,
  usePortalBootstrap,
  usePortalClient,
} from "./hooks";
import { AccountView } from "./pages/AccountView";
import { EditorialAuthView } from "./pages/AuthViews";
import { ClientsView } from "./pages/ClientsView";
import { HistoryView, InvitationsView, TrafficView } from "./pages/HistoryTrafficInvites";
import { OverviewBento } from "./pages/OverviewBento";
import { IS_MOCK_MODE, portalClient, resolveAdminConsoleUrl } from "./sdk/client";

function BentoShell({
  bootstrap,
  theme,
  onToggleTheme,
}: {
  bootstrap: PortalBootstrap | null;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  const client = usePortalClient();
  const { user, logout } = useAuthSession();
  const clientsState = useClients();
  const [section, setSection] = useState<BentoSection>("overview");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [probing, setProbing] = useState(false);

  const siteName = bootstrap?.branding.systemName || "YiYi Media";
  const logoUrl = bootstrap?.branding.logoUrl ? client.resolveUrl(bootstrap.branding.logoUrl) : null;
  const adminConsoleUrl = resolveAdminConsoleUrl(client);
  const invitationsEnabled = true;

  const runPing = useCallback(async () => {
    setProbing(true);
    try {
      await clientsState.probeLatencies();
    } finally {
      setProbing(false);
    }
  }, [clientsState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeModule: BentoModuleId | null = section.startsWith("mod:")
    ? (section.slice("mod:".length) as BentoModuleId)
    : null;

  return (
    <div className="min-h-screen bg-canvas text-ink pb-28">
      {/* Minimal Swiss Header */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSection("overview")}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            {logoUrl ? (
              <img src={logoUrl} alt={siteName} className="h-7 w-7 rounded-lg object-contain" />
            ) : (
              <div className="w-7 h-7 rounded-lg bg-accent text-white flex items-center justify-center font-bold text-xs shrink-0">
                {siteName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <span className="font-semibold text-sm tracking-tight truncate">{siteName}</span>
            {IS_MOCK_MODE && (
              <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[10px] font-mono text-ink-faint">MOCK</span>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-hairline bg-panel px-3 py-1.5 text-xs text-ink-muted hover:text-ink transition"
            >
              <Command className="w-3.5 h-3.5" />
              <span>搜索指令或跳转…</span>
              <span className="bento-kbd">⌘K</span>
            </button>
            <a
              href={adminConsoleUrl}
              className="hidden md:inline-flex items-center gap-1 rounded-xl border border-hairline bg-panel px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink transition"
              title="官方管理后台"
            >
              后台
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => setSection("account")}
              className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-panel px-2.5 py-1.5 text-xs font-medium"
            >
              <span className="w-5 h-5 rounded-full bg-accent-soft text-accent flex items-center justify-center text-[11px] font-bold">
                {(user?.username || "U").slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[96px] truncate hidden sm:inline">{user?.username || "用户"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {section === "overview" && (
          <OverviewBento
            bootstrap={bootstrap}
            latencies={clientsState.latencies}
            probing={probing}
            onRunPing={() => void runPing()}
            onNavigate={setSection}
          />
        )}
        {section === "clients" && (
          <ClientsView
            embyConfig={clientsState.embyConfig}
            importApps={clientsState.importApps}
            latencies={clientsState.latencies}
            loading={clientsState.loading}
            probing={probing}
            errorMessage={clientsState.error?.message ?? null}
            onProbe={() => void runPing()}
            buildSafeImportUrl={clientsState.buildSafeImportUrl}
          />
        )}
        {section === "history" && <HistoryView />}
        {section === "traffic" && <TrafficView />}
        {section === "invitations" && <InvitationsView bootstrap={bootstrap} />}
        {section === "account" && <AccountView onOpenModule={(mod) => setSection(`mod:${mod}`)} />}
        {activeModule && (
          <NativeModulePanel
            module={activeModule}
            bootstrap={bootstrap}
            onExit={() => setSection("overview")}
            onSwitchModule={(mod) => setSection(`mod:${mod}`)}
            onGoAccount={() => setSection("account")}
          />
        )}
      </main>

      <BottomDock
        active={section}
        theme={theme}
        invitationsEnabled={invitationsEnabled}
        onSelect={setSection}
        onOpenCommand={() => setPaletteOpen(true)}
        onToggleTheme={onToggleTheme}
        onLogout={() => void logout()}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        theme={theme}
        invitationsEnabled={invitationsEnabled}
        adminConsoleUrl={adminConsoleUrl}
        onSelectSection={setSection}
        onRunPingTest={() => {
          setSection("clients");
          void runPing();
        }}
        onToggleTheme={onToggleTheme}
        onLogout={() => void logout()}
      />
    </div>
  );
}

function BentoRouter() {
  const { data: bootstrap, loading: bootLoading } = usePortalBootstrap();
  const { authenticated, verifySession } = useAuthSession();
  const deepLinks = useDeepLinks();
  const { theme, toggleTheme } = useBentoTheme();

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
      <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-ink-muted bg-canvas">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        加载门户配置…
      </div>
    );
  }

  if (authenticated) {
    return <BentoShell bootstrap={bootstrap} theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <EditorialAuthView
      bootstrap={bootstrap}
      route={publicRoute}
      theme={theme}
      onToggleTheme={toggleTheme}
      onRouteChange={setPublicRoute}
      onAuthenticated={() => setPublicRoute("login")}
    />
  );
}

export function App({ client = portalClient }: { client?: PortalClient }) {
  return (
    <PortalProvider client={client}>
      <BentoRouter />
    </PortalProvider>
  );
}

export default App;
