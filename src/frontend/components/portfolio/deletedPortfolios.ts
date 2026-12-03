/** Server portfolios deleted on this device. Deletion is device-local, so they are kept out of the next server merge. */
const DELETED_PORTFOLIOS_STORAGE_KEY = "quantniti_deleted_portfolio_ids";

export function loadDeletedPortfolioIds(): Set<string> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(DELETED_PORTFOLIOS_STORAGE_KEY) ?? "[]");
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function rememberDeletedPortfolio(portfolioId: string): void {
  const ids = loadDeletedPortfolioIds();
  ids.add(portfolioId);
  try {
    window.localStorage.setItem(DELETED_PORTFOLIOS_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage unavailable: the portfolio may come back on the next visit
  }
}
