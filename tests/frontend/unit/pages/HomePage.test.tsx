import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HashRouter } from "react-router-dom";
import { HomePage } from "../../../../src/frontend/pages/HomePage";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";
import { mockApi, mockApiOffline } from "../../support/mockApi";
import { HOME_ROUTES, NIFTY_QUOTE, PORTFOLIO, REGIME } from "../../support/fixtures";
import { withRegime } from "../../support/withRegime";

describe("HomePage", () => {
  beforeEach(() => {
    localStorage.clear();
    mockApi(HOME_ROUTES);
    useAppStore.setState({ portfolios: [], activePortfolioId: null, learnedConcepts: new Set() });
  });

  const renderHomePage = () => render(<HashRouter>{withRegime(<HomePage />)}</HashRouter>);
  const card = (heading: RegExp) => screen.getByText(heading).closest("div.relative") as HTMLElement;

  it("renders Market Pulse with the NIFTY 50 quote the API sent", async () => {
    renderHomePage();
    expect(screen.getByTestId("market-pulse-card")).toBeInTheDocument();
    expect(await screen.findByText("24,567.80")).toBeInTheDocument();
    expect(screen.getByText(/-41\.20 \(-0\.17%\)/)).toBeInTheDocument();
  });

  it("labels a NIFTY quote the backend simulated, and does not label a real one", async () => {
    const first = renderHomePage();
    expect(await screen.findByText("24,567.80")).toBeInTheDocument();
    expect(screen.queryByText(/Simulated price/i)).not.toBeInTheDocument();
    first.unmount();

    mockApi({
      ...HOME_ROUTES,
      "GET /api/market/quote/%5ENSEI": { ...NIFTY_QUOTE, is_synthetic: true, provenance: "synthetic_brownian_step" },
    });
    renderHomePage();
    expect(await screen.findByText(/Simulated price/i)).toBeInTheDocument();
  });

  it("renders Regime Radar with the probabilities and description the API sent", async () => {
    renderHomePage();
    expect(screen.getByText(/Market regime radar/i)).toBeInTheDocument();
    expect(await screen.findByText("68%")).toBeInTheDocument();
    expect(screen.getByText("22%")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
    expect(screen.getByText(REGIME.description)).toBeInTheDocument();
    expect(screen.getByText("0.61")).toBeInTheDocument();
  });

  it("shows the offline state, not made-up data, in every live card when the API is down", async () => {
    mockApiOffline();
    renderHomePage();
    await waitFor(() => expect(screen.getAllByText("Can't reach the QuantNiti server")).toHaveLength(4));

    // NIFTY level, regime, picks and lessons are all absent instead of invented
    expect(screen.queryByText(/23,010/)).not.toBeInTheDocument();
    expect(within(card(/Market regime radar/i)).queryByText(/\d+%/)).not.toBeInTheDocument();
    expect(within(screen.getByTestId("market-pulse-card")).queryByText(/₹/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hurst/i)).not.toBeInTheDocument();
    expect(screen.queryByText("RELIANCE")).not.toBeInTheDocument();
    expect(screen.queryByText(/Market Regimes 101/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /try again/i })).toHaveLength(4);
  });

  it("retries the regime request when Try again is pressed", async () => {
    const user = userEvent.setup();
    mockApiOffline();
    renderHomePage();
    const retry = await within(card(/Market regime radar/i)).findByRole("button", { name: /try again/i });
    mockApi(HOME_ROUTES);
    await user.click(retry);
    expect(await screen.findByText("68%")).toBeInTheDocument();
  });

  it("shows OnboardingCard when no portfolio exists, and the portfolio snapshot when one is active", () => {
    const { unmount } = renderHomePage();

    expect(screen.getByText(/Start Your Investment Journey/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /explore stocks/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /build basket/i })).toBeInTheDocument();
    expect(screen.queryByTestId("portfolio-snapshot-card")).not.toBeInTheDocument();

    unmount();

    useAppStore.setState({
      portfolios: [
        {
          ...PORTFOLIO,
          portfolio_id: "port_1",
          name: "Virtual Paper Basket",
          current_value: 54200,
          invested_capital: 50000,
          total_pnl: 4200,
          total_pnl_pct: 8.4,
          pnl_1d: 310,
          pnl_1d_pct: 0.6,
          benchmark_comparison: { portfolio_return_pct: 0, nifty_return_pct: 0, bank_fd_return_pct: 0, alpha_vs_nifty: 3.2, alpha_vs_fd: 0 },
        },
      ],
      activePortfolioId: "port_1",
    });

    renderHomePage();
    const snapshot = screen.getByTestId("portfolio-snapshot-card");
    expect(within(snapshot).getByText("Virtual Paper Basket")).toBeInTheDocument();
    expect(within(snapshot).getByText(/Overall P&L/i)).toBeInTheDocument();
    expect(within(snapshot).getByText("+₹310")).toBeInTheDocument();
    expect(within(snapshot).getByText("+3.2%")).toBeInTheDocument();
    expect(screen.queryByText(/Start Your Investment Journey/i)).not.toBeInTheDocument();
  });

  it("says alpha is not available instead of inventing one when the portfolio has no benchmark", () => {
    useAppStore.setState({
      portfolios: [{ ...PORTFOLIO, portfolio_id: "port_1", name: "Basket", benchmark_comparison: null }],
      activePortfolioId: "port_1",
    });
    renderHomePage();
    const snapshot = screen.getByTestId("portfolio-snapshot-card");
    expect(within(snapshot).getByText("Not available")).toBeInTheDocument();
    expect(within(snapshot).queryByText(/420/)).not.toBeInTheDocument();
    expect(within(snapshot).queryByText(/2\.8/)).not.toBeInTheDocument();
  });

  it("says alpha is not available for a portfolio created today, which the server sends with a null alpha", () => {
    const benchmark = { portfolio_return_pct: 0, nifty_return_pct: null, bank_fd_return_pct: 0, alpha_vs_nifty: null, alpha_vs_fd: 0 };
    useAppStore.setState({
      portfolios: [{ ...PORTFOLIO, portfolio_id: "port_1", name: "Basket", benchmark_comparison: benchmark }],
      activePortfolioId: "port_1",
    });
    renderHomePage();
    const snapshot = screen.getByTestId("portfolio-snapshot-card");
    expect(within(snapshot).getByText("Not available")).toBeInTheDocument();
  });

  it("renders Top Recommendations sorted by 6M growth with a link to Explore", async () => {
    renderHomePage();
    expect(screen.getByText(/Top Regime Picks/i)).toBeInTheDocument();
    const picks = card(/Top Regime Picks/i);
    expect(await within(picks).findByText("RELIANCE")).toBeInTheDocument();
    expect(within(picks).getAllByText("TCS").length).toBeGreaterThanOrEqual(1);
    expect(within(picks).getByText("+18.2%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view all universe stocks/i })).toBeInTheDocument();
  });

  it("renders Learning Hub with the lessons the API sent, and counts learned ones", async () => {
    const user = userEvent.setup();
    renderHomePage();
    expect(screen.getByText(/Financial Learning Hub/i)).toBeInTheDocument();
    expect(await screen.findByText(/Market Regimes 101/i)).toBeInTheDocument();
    expect(screen.getByText(/Understanding Sharpe/i)).toBeInTheDocument();
    expect(screen.getByText("0/2")).toBeInTheDocument();

    await user.click(screen.getByText(/Market Regimes 101/i));
    await user.click(screen.getByRole("button", { name: /mark as learned/i }));
    expect(screen.getByText("1/2")).toBeInTheDocument();
  });

  it("renders Compounding Visualizer with interactive sliders and calculated output", () => {
    renderHomePage();
    expect(screen.getByText(/Compounding Visualizer/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Monthly SIP/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tenure/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Expected Return/i)).toBeInTheDocument();
    expect(screen.getByTestId("compounding-future-value")).toBeInTheDocument();
  });

  it("renders Video Facades section with lazy thumbnail cards", () => {
    renderHomePage();
    expect(screen.getByText(/Video Explainers/i)).toBeInTheDocument();
    expect(screen.getAllByTestId("video-facade-card").length).toBeGreaterThanOrEqual(2);
  });
});
