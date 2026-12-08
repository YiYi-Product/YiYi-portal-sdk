import { useCallback, useEffect, useMemo, useState } from "react";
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

export type BentoThemeMode = "light" | "dark";
const THEME_STORAGE_KEY = "yiyi_bento_theme";

function readInitialTheme(): BentoThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage restrictions
  }
  return "light";
}

export function useBentoTheme() {
  const [theme, setTheme] = useState<BentoThemeMode>(readInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  }, []);

  return { theme, setTheme, toggleTheme };
}

export function useTrendingPosters(limit = 12) {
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
