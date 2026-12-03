import { useEffect } from "react";
import { getPortfolios } from "../api/endpoints";
import type { PortfolioData } from "../api/portfolioTypes";
import { useAppStore } from "../store/useAppStore";
import { useApi } from "./useApi";

/**
 * Loads a signed-in user's portfolios from the server into the store, so every screen (Home, NitiBot, the order
 * sheet) sees them, not only the Portfolio page. A guest has none on the server and nothing is requested.
 */
export function useAccountPortfolios(): void {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const userId = useAppStore((s) => s.user?.id);
  const setPortfolios = useAppStore((s) => s.setPortfolios);
  const portfolios = useApi(getPortfolios, [userId], { enabled: isAuthenticated });

  useEffect(() => {
    // Ignore an answer that arrives after the user signed out or another user signed in
    if (!portfolios.data || useAppStore.getState().user?.id !== userId) return;
    setPortfolios(portfolios.data as PortfolioData[]);
  }, [portfolios.data]);
}
