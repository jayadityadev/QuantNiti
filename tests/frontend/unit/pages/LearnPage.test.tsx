import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HashRouter } from "react-router-dom";
import { LearnPage } from "../../../../src/frontend/pages/LearnPage";
import type { BacktestCompareResponse } from "../../../../src/frontend/api/types";
import { apiError, callsTo, mockApi, mockApiOffline } from "../../support/mockApi";
import { EXPLORE_STOCKS, LITERACY } from "../../support/fixtures";

const COMPARISON: BacktestCompareResponse = {
  symbol: "RELIANCE",
  name: "Reliance Industries",
  initial_capital: 100000,
  active_regime: "Sideways Consolidation",
  recommended_strategy: "RSI Mean Reversion",
  recommended_strategy_key: "RSI_MEAN_REVERSION",
  recommendation_reason: "Mean reversion suits a range-bound market.",
  strategies: [
    { strategy: "Buy & Hold", strategy_key: "BUY_AND_HOLD", total_return_pct: 9.5, sharpe_ratio: 0.5, max_drawdown_pct: -14 },
    { strategy: "RSI Mean Reversion", strategy_key: "RSI_MEAN_REVERSION", total_return_pct: 17.3, sharpe_ratio: 1.1, max_drawdown_pct: -6 },
    { strategy: "Dual Momentum", strategy_key: "DUAL_MOMENTUM", total_return_pct: null, sharpe_ratio: null, max_drawdown_pct: null, error: "No data" },
  ],
};

const routes = () => ({
  "GET /api/explore/stocks": EXPLORE_STOCKS,
  "GET /api/backtest/compare": COMPARISON,
  "GET /api/backtest/shootout": apiError(404, "No shootout"),
  "GET /api/literacy/all": LITERACY,
});

const renderLearn = () =>
  render(
    <HashRouter>
      <LearnPage />
    </HashRouter>
  );

describe("LearnPage", () => {
  it("lists the server's universe and shows the backtest comparison the API returned", async () => {
    mockApi(routes());
    renderLearn();
    const select = await screen.findByLabelText(/Select asset from universe/i);
    expect(within(select).getAllByRole("option")).toHaveLength(EXPLORE_STOCKS.length);
    expect(screen.getByText(/Select asset from universe/i)).toHaveTextContent("(3 assets)");

    expect(await screen.findByText("Mean reversion suits a range-bound market.")).toBeInTheDocument();
    expect(screen.getByText("+17.3%")).toBeInTheDocument();
    // a strategy the engine could not score says so, rather than showing a made-up number
    expect(screen.getAllByText("Not available").length).toBeGreaterThanOrEqual(3);
  });

  it("asks for the comparison of the asset the reader picks", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi(routes());
    renderLearn();
    await screen.findByText("Mean reversion suits a range-bound market.");
    expect(callsTo(fetchMock, "GET /api/backtest/compare")[0].url.searchParams.get("symbol")).toBe("RELIANCE");

    await user.selectOptions(screen.getByLabelText(/Select asset from universe/i), "TCS");
    await screen.findByText("Mean reversion suits a range-bound market.");
    const calls = callsTo(fetchMock, "GET /api/backtest/compare");
    expect(calls[calls.length - 1].url.searchParams.get("symbol")).toBe("TCS");
  });

  it("shows the offline state, with no invented strategies or assets, when the server is down", async () => {
    mockApiOffline();
    renderLearn();
    expect((await screen.findAllByText("Can't reach the QuantNiti server")).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("RSI Mean Reversion")).not.toBeInTheDocument();
    expect(screen.queryByText(/Sideways Consolidation/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Select asset from universe/i)).not.toBeInTheDocument();
    expect(screen.queryByText("58")).not.toBeInTheDocument();
  });

  it("shows the API's message when the comparison fails for the chosen asset", async () => {
    mockApi({ ...routes(), "GET /api/backtest/compare": apiError(422, "Not enough price history.") });
    renderLearn();
    expect(await screen.findByText("Not enough price history.")).toBeInTheDocument();
    expect(screen.queryByText("RSI Mean Reversion")).not.toBeInTheDocument();
  });
});
