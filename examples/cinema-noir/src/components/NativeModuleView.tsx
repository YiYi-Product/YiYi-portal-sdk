import type { PortalBootstrap } from "@yiyi/portal-sdk";
import { useAuthSession } from "@yiyi/portal-sdk/react";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { AppleTvPage } from "../modules/AppleTvPage";
import { CloudDrivePage } from "../modules/CloudDrivePage";
import { PlayerPage } from "../modules/PlayerPage";
import { SecurityPage } from "../modules/SecurityPage";
import { SessionsPage } from "../modules/SessionsPage";
import { SubscriptionsPage } from "../modules/SubscriptionsPage";

export type NativeModuleId =
  | "player"
  | "subscriptions"
  | "cloud"
  | "appletv"
  | "security"
  | "sessions";

export function NativeModuleView({
  module,
  bootstrap,
  onExit,
  onNavigateModule,
  onGoAccount,
}: {
  module: NativeModuleId;
  bootstrap: PortalBootstrap | null;
  onExit: () => void;
  onNavigateModule: (mod: NativeModuleId) => void;
  onGoAccount: () => void;
}) {
  const { user } = useAuthSession();
  const [pendingSubQuery, setPendingSubQuery] = useState("");
  const webPlayerEnabled =
    bootstrap?.branding.webPlayerEnabled !== false && user?.webPlayerEnabled !== false;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" className="cinema-btn-ghost text-xs" onClick={onExit}>
          <ArrowLeft className="w-3.5 h-3.5" />
          返回影院首页
        </button>
        <span className="text-[11px] uppercase tracking-[0.22em] text-gold">NATIVE MODULE</span>
      </div>

      {module === "player" && (
        <PlayerPage
          webPlayerEnabled={webPlayerEnabled}
          onRequestSubscribe={(q) => {
            setPendingSubQuery(q);
            onNavigateModule("subscriptions");
          }}
        />
      )}
      {module === "subscriptions" && (
        <SubscriptionsPage
          initialQuery={pendingSubQuery}
          onInitialQueryConsumed={() => setPendingSubQuery("")}
          onOpenPlayer={() => onNavigateModule("player")}
        />
      )}
      {module === "cloud" && <CloudDrivePage />}
      {module === "appletv" && <AppleTvPage />}
      {module === "security" && <SecurityPage onGoAccount={onGoAccount} />}
      {module === "sessions" && <SessionsPage />}
    </div>
  );
}
