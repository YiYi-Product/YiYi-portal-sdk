import { PortalProvider, useAuthSession, usePortalBootstrap } from "@yiyi/portal-sdk/react";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { portalClient } from "./sdk/client";
import { AuthStage } from "./views/AuthStage";
import { CinemaPortal } from "./views/CinemaPortal";

function RootRouter() {
  const { data: bootstrap, loading } = usePortalBootstrap();
  const { authenticated, verifySession } = useAuthSession();

  useEffect(() => {
    if (bootstrap?.branding.systemName) {
      document.title = `${bootstrap.branding.systemName} · Cinema Noir`;
    }
  }, [bootstrap?.branding.systemName]);

  useEffect(() => {
    if (authenticated) {
      void verifySession();
    }
  }, [authenticated, verifySession]);

  if (loading && !bootstrap) {
    return (
      <div className="min-h-screen bg-obsidian flex items-center justify-center gap-2.5 text-sm text-ash">
        <Loader2 className="w-5 h-5 animate-spin text-gold" />
        正在开启暗黑放映厅…
      </div>
    );
  }

  if (authenticated) {
    return <CinemaPortal bootstrap={bootstrap} />;
  }

  return <AuthStage bootstrap={bootstrap} onAuthenticated={() => void verifySession()} />;
}

export default function App() {
  return (
    <PortalProvider client={portalClient}>
      <RootRouter />
    </PortalProvider>
  );
}
