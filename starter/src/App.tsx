import type { PortalClient } from "@yiyi/portal-sdk";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { PortalProvider, useAuthSession, useDeepLinks, usePortalBootstrap } from "./hooks";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { LoginPage } from "./pages/LoginPage";
import { PortalShell } from "./pages/PortalShell";
import { RegisterPage } from "./pages/RegisterPage";
import { portalClient } from "./sdk/client";

type PublicRoute = "login" | "register" | "forgot-password";

function PortalRouter() {
  const { data: bootstrap, loading: bootLoading } = usePortalBootstrap();
  const { authenticated, verifySession } = useAuthSession();
  const deepLinks = useDeepLinks();

  const [publicRoute, setPublicRoute] = useState<PublicRoute>(() =>
    deepLinks.inviteCode ? "register" : "login",
  );

  useEffect(() => {
    if (bootstrap?.branding.systemName) {
      document.title = bootstrap.branding.systemName;
    }
  }, [bootstrap?.branding.systemName]);

  useEffect(() => {
    if (authenticated) {
      void verifySession();
    }
  }, [authenticated, verifySession]);

  if (bootLoading && !bootstrap) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-ink-muted">
        <Loader2 className="w-5 h-5 animate-spin text-accent" />
        正在加载门户配置...
      </div>
    );
  }

  if (authenticated) {
    return <PortalShell bootstrap={bootstrap} />;
  }

  if (publicRoute === "register") {
    return (
      <RegisterPage
        bootstrap={bootstrap}
        onBack={() => setPublicRoute("login")}
        onSuccess={() => setPublicRoute("login")}
      />
    );
  }

  if (publicRoute === "forgot-password") {
    return <ForgotPasswordPage onBack={() => setPublicRoute("login")} />;
  }

  return (
    <LoginPage
      bootstrap={bootstrap}
      onNavigate={(route) => setPublicRoute(route)}
      onSuccess={() => setPublicRoute("login")}
    />
  );
}

export interface AppProps {
  client?: PortalClient;
}

export function App({ client = portalClient }: AppProps) {
  return (
    <PortalProvider client={client}>
      <PortalRouter />
    </PortalProvider>
  );
}

export default App;
