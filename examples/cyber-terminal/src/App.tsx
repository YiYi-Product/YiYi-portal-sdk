import { PortalProvider, useAuthSession, usePortalBootstrap } from "@yiyi/portal-sdk/react";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { portalClient } from "./sdk/client";
import { CyberHudPortal } from "./views/CyberHudPortal";
import { TerminalAuth } from "./views/TerminalAuth";

function HudRoot() {
  const { data: bootstrap, loading } = usePortalBootstrap();
  const { authenticated, verifySession } = useAuthSession();

  useEffect(() => {
    if (bootstrap?.branding.systemName) {
      document.title = `${bootstrap.branding.systemName} // CYBER TERMINAL`;
    }
  }, [bootstrap?.branding.systemName]);

  useEffect(() => {
    if (authenticated) {
      void verifySession();
    }
  }, [authenticated, verifySession]);

  if (loading && !bootstrap) {
    return (
      <div className="min-h-screen hud-bg flex items-center justify-center gap-2 text-xs text-matrix">
        <Loader2 className="w-4 h-4 animate-spin" />
        &gt; INITIALIZING TELEMETRY HANDSHAKE...
      </div>
    );
  }

  if (authenticated) {
    return <CyberHudPortal bootstrap={bootstrap} />;
  }

  return <TerminalAuth bootstrap={bootstrap} onAuthenticated={() => void verifySession()} />;
}

export default function App() {
  return (
    <PortalProvider client={portalClient}>
      <HudRoot />
    </PortalProvider>
  );
}
