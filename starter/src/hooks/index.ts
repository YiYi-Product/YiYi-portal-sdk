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

export function useTrendingPosters(limit = 18) {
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
