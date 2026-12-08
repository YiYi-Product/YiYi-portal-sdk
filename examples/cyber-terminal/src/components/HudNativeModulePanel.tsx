import type { PortalBootstrap } from "@yiyi/portal-sdk";
import { useAuthSession } from "@yiyi/portal-sdk/react";
import { Terminal } from "lucide-react";
import { useState } from "react";
import { AppleTvPage } from "../modules/AppleTvPage";
import { CloudDrivePage } from "../modules/CloudDrivePage";
import { PlayerPage } from "../modules/PlayerPage";
import { SecurityPage } from "../modules/SecurityPage";
import { SessionsPage } from "../modules/SessionsPage";
import { SubscriptionsPage } from "../modules/SubscriptionsPage";

export type HudModuleId =
  | "player"
  | "subscriptions"
  | "cloud"
  | "appletv"
  | "security"
  | "sessions";

const LABELS: Record<HudModuleId, string> = {
  player: "MOD_PLAYER // NATIVE_HLS_WEBPLAYER",
  subscriptions: "MOD_SUBS // REQUEST_&_TORRENT_INGEST",
  cloud: "MOD_CLOUD302 // PERSONAL_DRIVE_POOL",
  appletv: "MOD_APPLETV // PROXY_MODULE_PAIRING",
  security: "MOD_SEC // TELEGRAM_2FA_GUARD",
  sessions: "MOD_SESS // ACTIVE_TERMINALS",
};

export function HudNativeModulePanel({
  module,
  bootstrap,
  onSwitchModule,
  onGoAccount,
}: {
  module: HudModuleId;
  bootstrap: PortalBootstrap | null;
  onSwitchModule: (mod: HudModuleId) => void;
  onGoAccount: () => void;
}) {
  const { user } = useAuthSession();
  const [pendingSubQuery, setPendingSubQuery] = useState("");
  const webPlayerEnabled =
    bootstrap?.branding.webPlayerEnabled !== false && user?.webPlayerEnabled !== false;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-matrix border-b border-matrix/25 pb-2">
        <Terminal className="w-4 h-4 shrink-0" />
        <span className="font-bold tracking-wider">[{LABELS[module]}]</span>
      </div>

      {module === "player" && (
        <PlayerPage
          webPlayerEnabled={webPlayerEnabled}
          onRequestSubscribe={(q) => {
            setPendingSubQuery(q);
            onSwitchModule("subscriptions");
          }}
        />
      )}
      {module === "subscriptions" && (
        <SubscriptionsPage
          initialQuery={pendingSubQuery}
          onInitialQueryConsumed={() => setPendingSubQuery("")}
          onOpenPlayer={() => onSwitchModule("player")}
        />
      )}
      {module === "cloud" && <CloudDrivePage />}
      {module === "appletv" && <AppleTvPage />}
      {module === "security" && <SecurityPage onGoAccount={onGoAccount} />}
      {module === "sessions" && <SessionsPage />}
    </div>
  );
}
