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

export type SakuraModuleId =
  | "player"
  | "subscriptions"
  | "cloud"
  | "appletv"
  | "security"
  | "sessions";

export const SAKURA_MODULE_META: Record<
  SakuraModuleId,
  { title: string; subtitle: string; gradient: string }
> = {
  player: { title: "樱花网页播放器", subtitle: "浏览器即开即看，音轨字幕随心切换", gradient: "from-pink-400 to-rose-500" },
  subscriptions: { title: "新番求片与追更", subtitle: "搜一搜想看的番剧，自动帮你盯更新", gradient: "from-violet-400 to-purple-500" },
  cloud: { title: "我的网盘 302", subtitle: "绑定个人云盘账号，高速直链畅享原画", gradient: "from-sky-400 to-indigo-500" },
  appletv: { title: "Apple TV 电视配对", subtitle: "客厅大屏追番，一键生成代理配置", gradient: "from-amber-400 to-orange-500" },
  security: { title: "账号安全守护", subtitle: "Telegram 登录保护与安全通知中心", gradient: "from-emerald-400 to-teal-500" },
  sessions: { title: "在线设备列表", subtitle: "管理已登录的手机、平板与电视端会话", gradient: "from-fuchsia-400 to-pink-500" },
};

export function SakuraNativeModulePanel({
  module,
  bootstrap,
  onExit,
  onSwitchModule,
  onGoAccount,
}: {
  module: SakuraModuleId;
  bootstrap: PortalBootstrap | null;
  onExit: () => void;
  onSwitchModule: (mod: SakuraModuleId) => void;
  onGoAccount: () => void;
}) {
  const { user } = useAuthSession();
  const [pendingSubQuery, setPendingSubQuery] = useState("");
  const webPlayerEnabled =
    bootstrap?.branding.webPlayerEnabled !== false && user?.webPlayerEnabled !== false;
  const meta = SAKURA_MODULE_META[module];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button type="button" className="sakura-btn-soft px-3 py-2" onClick={onExit} aria-label="返回">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h2 className="text-base font-bold text-ink">{meta.title}</h2>
          <p className="text-xs text-ink-muted">{meta.subtitle}</p>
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
