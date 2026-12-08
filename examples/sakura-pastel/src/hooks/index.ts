import { useEffect, useMemo, useState } from "react";
import { parseDeepLink, type TrendingPosterItem } from "@yiyi/portal-sdk";
import { usePortalClient } from "@yiyi/portal-sdk/react";

export {
  PortalProvider,
  useAccountSecurity,
  useAppleTv,
  useAuthSession,
  useCheckin,
  useClients,
  useCloudPool,
  useInvitations,
  useLoginFlow,
  usePasswordResetFlow,
  usePortalBootstrap,
  usePortalClient,
  usePortalOverview,
  useRegisterFlow,
  useRenewal,
  useSubscriptions,
  useTraffic,
  useWatchAndFavorites,
  useWebPlayer,
} from "@yiyi/portal-sdk/react";

export function useTrendingPosters(limit = 8) {
  const client = usePortalClient();
  const [items, setItems] = useState<TrendingPosterItem[]>([]);

  useEffect(() => {
    let active = true;
    void client.trending
      .listPosters(limit)
      .then((list) => {
        if (active) setItems(list);
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, [client, limit]);

  return items;
}

export function useDeepLinks() {
  return useMemo(() => parseDeepLink(), []);
}

export function getTimeGreeting(): { greeting: string; sub: string } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return { greeting: "早安呀", sub: "元气满满的一天，来看看新番更新了吗？" };
  if (hour >= 11 && hour < 14) return { greeting: "午安小憩", sub: "午休配一集下饭番，刚刚好~" };
  if (hour >= 14 && hour < 18) return { greeting: "下午茶时间", sub: "阳光正好，今天想看哪一部宝藏作品？" };
  if (hour >= 18 && hour < 23) return { greeting: "晚上好呀", sub: "放松一下，开启今晚的沉浸追番时光吧！" };
  return { greeting: "深夜观影愉快", sub: "夜深人静，记得调低亮度早点休息哦~" };
}
