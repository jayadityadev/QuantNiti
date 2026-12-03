import { useEffect } from "react";
import { getPortfolios } from "../api/endpoints";
import type { PortfolioData } from "../api/portfolioTypes";
import { useAppStore } from "../store/useAppStore";
import { useApi, type UseApiResult } from "./useApi";

export interface AccountPortfolioLoad {
  portfolios: PortfolioData[];
  /** The store's portfoliosVersion when the request was sent: a change made since then makes this answer stale */
  requestedAtVersion: number;
}

/**
 * Loads a signed-in user's portfolios from the server into the store. The answer is dropped if another user signed
 * in meanwhile, or if the user made or deleted a goal after the request was sent (it would undo that change).
 */
export function useServerPortfolios(): UseApiResult<AccountPortfolioLoad> {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const userId = useAppStore((s) => s.user?.id);
  const load = useApi(
    async (signal) => {
      const requestedAtVersion = useAppStore.getState().portfoliosVersion;
      const portfolios = (await getPortfolios(signal)) as PortfolioData[];
      return { portfolios, requestedAtVersion };
    },
    [userId],
    { enabled: isAuthenticated }
  );

  useEffect(() => {
    if (!load.data || !userId) return;
    useAppStore.getState().applyServerPortfolios(userId, load.data.portfolios, load.data.requestedAtVersion);
  }, [load.data]);

  return load;
}

/**
 * Keeps a signed-in user's portfolios in the store, so every screen (Home, NitiBot, the order sheet) sees them, not
 * only the Portfolio page. A guest has none on the server and nothing is requested.
 */
export function useAccountPortfolios(): void {
  useServerPortfolios();
}
