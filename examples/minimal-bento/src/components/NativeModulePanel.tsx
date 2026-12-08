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

export type BentoModuleId =
  | "player"
  | "subscriptions"
  | "cloud"
  | "appletv"
  | "security"
  | "sessions";

export const BENTO_MODULE_META: Record<BentoModuleId, { title: string; tag: string }> = {
  player: { title: "网页播放器", tag: "WEB PLAYER" },
  subscriptions: { title: "求片与追更订阅", tag: "SUBSCRIPTIONS" },
  cloud: { title: "个人网盘 302", tag: "CLOUD 302" },
  appletv: { title: "Apple TV 配对", tag: "APPLE TV" },
  security: { title: "登录安全中心", tag: "SECURITY" },
  sessions: { title: "活跃设备管理", tag: "SESSIONS" },
};

export interface NativeModulePanelProps {
  module: BentoModuleId;
  bootstrap: PortalBootstrap | null;
  onExit: () => void;
  onSwitchModule: (mod: BentoModuleId) => void;
  onGoAccount: () => void;
}

export function NativeModulePanel({
  module,
  bootstrap,
  onExit,
  onSwitchModule,
  onGoAccount,
}: NativeModulePanelProps) {
  const { user } = useAuthSession();
  const [pendingSubQuery, setPendingSubQuery] = useState("");
  const webPlayerEnabled =
    bootstrap?.branding.webPlayerEnabled !== false && user?.webPlayerEnabled !== false;
  const meta = BENTO_MODULE_META[module];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" className="bento-btn-ghost px-2.5 py-2" onClick={onExit} aria-label="返回概览">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="text-[11px] font-mono tracking-wider text-ink-faint">{meta.tag}</div>
            <h2 className="text-sm font-semibold tracking-tight">{meta.title}</h2>
          </div>
        </div>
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
