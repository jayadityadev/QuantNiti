import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { PortfolioPage } from "../../../src/frontend/pages/PortfolioPage";
import { useAppStore } from "../../../src/frontend/store/useAppStore";
import { DEMO_HOLDINGS } from "../../../src/frontend/components/portfolio/demoPortfolioData";
import type { CompoundingResponse } from "../../../src/frontend/api/types";
import { apiError, callsTo, mockApi, mockApiOffline } from "../support/mockApi";
import { PORTFOLIO } from "../support/fixtures";
import { signInAs, signedOutGuest } from "../support/auth";

const COMPOUNDING: CompoundingResponse = {
  initial_lump_sum: 205000,
  monthly_sip: 0,
  tenure_years: 10,
  expected_return_pct: 13,
  step_up_pct: 0,
  annual_volatility_pct: 15,
  lump_sum_summary: { total_invested: 205000, future_value: 695000, wealth_gain: 490000, cagr_pct: 13 },
  regular_sip_summary: { total_invested: 0, future_value: 0, wealth_gain: 0, cagr_pct: 0 },
  step_up_sip_summary: { total_invested: 0, future_value: 0, wealth_gain: 0, cagr_pct: 0 },
  tipping_point: { is_reached: false, description: "" },
  yearly_trajectories: [
    {
      year: 1,
      invested_lump_sum: 205000,
      value_lump_sum: 231000,
      invested_sip: 0,
      value_sip: 0,
      invested_step_up: 0,
      value_step_up: 0,
      bank_fd_value: 219000,
      gbm_pessimistic_10th: 200000,
      gbm_base_50th: 231000,
      gbm_optimistic_90th: 265000,
    },
  ],
  bank_fd_hurdle_value: 403000,
  alpha_vs_bank_fd: 292000,
};

const realPortfolio = {
  ...PORTFOLIO,
  portfolio_id: "port_real_1",
  name: "Retirement 2050",
  initial_capital: 200000,
  cash: 20000,
  invested_capital: 180000,
  current_value: 205000,
  total_pnl: 5000,
  total_pnl_pct: 2.5,
  pnl_1d: 1200,
  pnl_1d_pct: 0.6,
  holdings: DEMO_HOLDINGS.slice(0, 3),
  benchmark_comparison: {
    portfolio_return_pct: 2.5,
    nifty_return_pct: 1.8,
    bank_fd_return_pct: 0.8,
    alpha_vs_nifty: 0.7,
    alpha_vs_fd: 1.7,
  },
};

const Where = () => <span data-testid="where">{useLocation().pathname}</span>;

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/portfolio"]}>
      <PortfolioPage />
      <Where />
    </MemoryRouter>
  );

describe("PortfolioPage", () => {
  beforeEach(() => {
    signedOutGuest();
    mockApi({ "GET /api/portfolios": [], "POST /api/portfolio/compounding": COMPOUNDING });
  });

  it("renders the labelled Demo Portfolio when no portfolios exist", async () => {
    renderPage();

    expect(screen.getByText(/This is a demo portfolio/i)).toBeInTheDocument();
    // the hero card and the projection chart both say they are a demo
    expect(screen.getAllByText(/DEMO PREVIEW/i)).toHaveLength(2);
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/Can't reach/i)).not.toBeInTheDocument());
  });

  it("opens Grow when 'Build Your Own' is clicked in the demo", () => {
    renderPage();
    fireEvent.click(screen.getAllByRole("button", { name: /Build Your Own/i })[0]);
    expect(screen.getByTestId("where")).toHaveTextContent("/grow");
  });

  it("renders a signed-in user's portfolio from the server, with the compounding projection the server computed", async () => {
    signInAs();
    const fetchMock = mockApi({ "GET /api/portfolios": [realPortfolio], "POST /api/portfolio/compounding": COMPOUNDING });
    renderPage();

    expect(await screen.findByText(/Retirement 2050/i)).toBeInTheDocument();
    expect(screen.queryByText(/This is a demo portfolio/i)).not.toBeInTheDocument();
    expect(screen.getByText("₹2,05,000")).toBeInTheDocument();
    await waitFor(() => expect(callsTo(fetchMock, "POST /api/portfolio/compounding")).toHaveLength(1));
    expect(callsTo(fetchMock, "POST /api/portfolio/compounding")[0].body).toEqual({
      portfolio_id: "port_real_1",
      initial_lump_sum: 205000,
      // no SIP: the FD hurdle must be funded by the same money as the projection cone
      monthly_sip: 0,
      tenure_years: 10,
    });
  });

  it("shows an offline state, not a made-up projection, when the compounding request fails", async () => {
    signInAs();
    mockApi({ "GET /api/portfolios": [realPortfolio], "POST /api/portfolio/compounding": apiError(500, "Projection engine is down.") });
    renderPage();
    expect(await screen.findByText("Projection engine is down.")).toBeInTheDocument();
    expect(screen.getByText(/Retirement 2050/i)).toBeInTheDocument();
  });

  it("tells a signed-in reader the server cannot be reached while still showing the portfolios loaded earlier", async () => {
    signInAs();
    useAppStore.setState({ portfolios: [realPortfolio], activePortfolioId: "port_real_1" });
    mockApiOffline();
    renderPage();
    expect((await screen.findAllByText("Can't reach the QuantNiti server")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Showing the portfolios loaded earlier/i)).toBeInTheDocument();
    expect(screen.getByText(/Retirement 2050/i)).toBeInTheDocument();
  });

  it("shows the offline notice above the demo when a signed-in user has nothing loaded and the server is down", async () => {
    signInAs();
    mockApiOffline();
    renderPage();
    expect(await screen.findByText("Can't reach the QuantNiti server")).toBeInTheDocument();
    expect(screen.getByText(/This is a demo portfolio/i)).toBeInTheDocument();
  });

  it("a signed-in user's list is exactly what the server holds: nothing from the device is merged in", async () => {
    signInAs();
    useAppStore.setState({ portfolios: [realPortfolio], activePortfolioId: "port_real_1" });
    mockApi({ "GET /api/portfolios": [PORTFOLIO], "POST /api/portfolio/compounding": COMPOUNDING });
    renderPage();
    await waitFor(() =>
      expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual([PORTFOLIO.portfolio_id])
    );
    expect(useAppStore.getState().activePortfolioId).toBe(PORTFOLIO.portfolio_id);
  });

  it("a guest never asks the server for portfolios and sees no error", async () => {
    const fetchMock = mockApi({});
    renderPage();
    await act(async () => {});
    expect(callsTo(fetchMock, "GET /api/portfolios")).toHaveLength(0);
    expect(screen.queryByText(/Can't reach/i)).not.toBeInTheDocument();
    expect(screen.getByText(/This is a demo portfolio/i)).toBeInTheDocument();
  });

  it("a signed-in user's new goal is created by the server and listed from its answer", async () => {
    signInAs();
    const created = { ...PORTFOLIO, portfolio_id: "port_new_1", name: "Dream House" };
    const fetchMock = mockApi({
      "GET /api/portfolios": [],
      "POST /api/portfolios/activate": created,
      "POST /api/portfolio/compounding": COMPOUNDING,
    });
    renderPage();
    await act(async () => {});

    fireEvent.click(screen.getByRole("button", { name: /New Goal/i }));
    fireEvent.change(screen.getByLabelText(/Portfolio \/ Goal Name/i), { target: { value: "Dream House" } });
    fireEvent.click(screen.getByRole("button", { name: /Create Virtual Portfolio/i }));

    await waitFor(() => expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual(["port_new_1"]));
    expect(callsTo(fetchMock, "POST /api/portfolios/activate")[0].body).toMatchObject({
      name: "Dream House",
      capital: 100000,
      horizon: "6M",
      risk_persona: "Balanced",
    });
    expect(callsTo(fetchMock, "POST /api/portfolios/activate")[0].body).not.toHaveProperty("basket_id");
    // The server's portfolio is never written to this device
    expect(localStorage.getItem("quantniti_portfolios")).toBeNull();
  });

  it("a list request that was already in flight when a new goal was created does not remove the new goal", async () => {
    signInAs();
    let releaseList: (value: unknown) => void = () => undefined;
    const created = { ...PORTFOLIO, portfolio_id: "port_new_2", name: "Dream House" };
    mockApi({
      "GET /api/portfolios": () => new Promise((resolve) => (releaseList = resolve)),
      "POST /api/portfolios/activate": created,
      "POST /api/portfolio/compounding": COMPOUNDING,
      "GET /api/portfolio/port_new_2/rebalance": apiError(404, "none"),
    });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /New Goal/i }));
    fireEvent.change(screen.getByLabelText(/Portfolio \/ Goal Name/i), { target: { value: "Dream House" } });
    fireEvent.click(screen.getByRole("button", { name: /Create Virtual Portfolio/i }));
    await waitFor(() => expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual(["port_new_2"]));

    // The list the server read before the goal existed arrives late
    await act(async () => releaseList([]));
    expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual(["port_new_2"]);
  });

  it("a create that answers after the user signed out changes neither the guest's goals nor the screen", async () => {
    signedOutGuest();
    const guestGoal = { ...PORTFOLIO, portfolio_id: "local_1764730000009", name: "Guest goal", holdings: [] };
    localStorage.setItem("quantniti_portfolios", JSON.stringify([guestGoal]));
    signInAs();
    let releaseCreate: ((value: unknown) => void) | null = null;
    mockApi({
      "GET /api/portfolios": [],
      "POST /api/portfolios/activate": () => new Promise((resolve) => (releaseCreate = resolve)),
      "POST /api/portfolio/compounding": COMPOUNDING,
    });
    renderPage();
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /New Goal/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create Virtual Portfolio/i }));
    await waitFor(() => expect(releaseCreate).not.toBeNull());

    act(() => useAppStore.getState().logout());
    await act(async () => releaseCreate!({ ...PORTFOLIO, portfolio_id: "port_late_1", name: "Late account goal" }));

    expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual([guestGoal.portfolio_id]);
    expect(localStorage.getItem("quantniti_portfolios")).not.toContain("port_late_1");
    expect(JSON.parse(localStorage.getItem("quantniti_portfolios")!)).toEqual([guestGoal]);
  });

  it("a failed create shows the server's message in the sheet and lists nothing", async () => {
    signInAs();
    mockApi({ "GET /api/portfolios": [], "POST /api/portfolios/activate": apiError(503, "Live market data is unavailable right now.") });
    renderPage();
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /New Goal/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create Virtual Portfolio/i }));
    expect(await screen.findByText("Live market data is unavailable right now.")).toBeInTheDocument();
    expect(useAppStore.getState().portfolios).toEqual([]);
  });

  it("a new goal is saved on this device as cash with no holdings, and is never sent to the server", async () => {
    const fetchMock = mockApi({ "GET /api/portfolios": [], "POST /api/portfolio/compounding": COMPOUNDING });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /New Goal/i }));
    expect(screen.getByText(/Create New Goal Portfolio/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Create Virtual Portfolio/i }));

    await waitFor(() => expect(useAppStore.getState().portfolios).toHaveLength(1));
    const created = useAppStore.getState().portfolios[0];
    expect(created.portfolio_id.startsWith("local_")).toBe(true);
    expect(created.holdings).toEqual([]);
    expect(created.cash).toBe(created.initial_capital);
    expect(created.current_value).toBe(created.initial_capital);
    expect(created.total_pnl).toBe(0);
    expect(created.pnl_1d).toBe(0);
    expect(screen.queryByText(/This is a demo portfolio/i)).not.toBeInTheDocument();
    expect(screen.getByText(/No holdings in this portfolio yet/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, "POST /api/portfolios/activate")).toHaveLength(0);
    expect(callsTo(fetchMock, "GET /api/portfolios")).toHaveLength(0);

    // the projection for a device-only goal does not name a server portfolio
    await waitFor(() => expect(callsTo(fetchMock, "POST /api/portfolio/compounding")).toHaveLength(1));
    expect(callsTo(fetchMock, "POST /api/portfolio/compounding")[0].body).not.toHaveProperty("portfolio_id");
    expect(callsTo(fetchMock, "POST /api/portfolio/compounding")[0].body).toMatchObject({ monthly_sip: 0 });
  });

  it("the create-goal modal's Grow link opens Grow", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /New Goal/i }));
    fireEvent.click(screen.getByRole("button", { name: /Grow Wizard/i }));
    expect(screen.getByTestId("where")).toHaveTextContent("/grow");
  });

  it("reverts to the Demo Portfolio when the last portfolio is deleted from this device", async () => {
    vi.spyOn(window, "confirm").mockImplementation(() => true);
    useAppStore.setState({ portfolios: [realPortfolio], activePortfolioId: "port_real_1" });
    renderPage();

    expect(screen.queryByText(/This is a demo portfolio/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Delete Portfolio/i }));

    await waitFor(() => {
      expect(useAppStore.getState().portfolios.length).toBe(0);
      expect(screen.getByText(/This is a demo portfolio/i)).toBeInTheDocument();
    });
    vi.restoreAllMocks();
  });

  it("deleting a signed-in user's portfolio deletes it on the server, so it stays gone on the next visit", async () => {
    vi.spyOn(window, "confirm").mockImplementation(() => true);
    signInAs();
    const portfolioList: unknown[] = [PORTFOLIO];
    const fetchMock = mockApi({
      "GET /api/portfolios": () => portfolioList,
      [`DELETE /api/portfolios/${PORTFOLIO.portfolio_id}`]: () => {
        portfolioList.length = 0;
        return { deleted: true, portfolio_id: PORTFOLIO.portfolio_id };
      },
      "POST /api/portfolio/compounding": COMPOUNDING,
    });
    const first = renderPage();
    expect(await screen.findByText(PORTFOLIO.name)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Delete Portfolio/i }));
    await waitFor(() => expect(useAppStore.getState().portfolios).toHaveLength(0));
    expect(callsTo(fetchMock, `DELETE /api/portfolios/${PORTFOLIO.portfolio_id}`)).toHaveLength(1);
    first.unmount();

    // Visiting again asks the server, which no longer holds it; no device-side list of deleted ids is involved
    renderPage();
    await act(async () => {});
    expect(useAppStore.getState().portfolios).toHaveLength(0);
    expect(screen.getByText(/This is a demo portfolio/i)).toBeInTheDocument();
    expect(localStorage.getItem("quantniti_deleted_portfolio_ids")).toBeNull();
    vi.restoreAllMocks();
  });

  it("keeps the portfolio and says so when the server cannot delete it", async () => {
    vi.spyOn(window, "confirm").mockImplementation(() => true);
    signInAs();
    mockApi({
      "GET /api/portfolios": [PORTFOLIO],
      [`DELETE /api/portfolios/${PORTFOLIO.portfolio_id}`]: apiError(500, "Could not delete right now."),
      "POST /api/portfolio/compounding": COMPOUNDING,
    });
    renderPage();
    expect(await screen.findByText(PORTFOLIO.name)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Delete Portfolio/i }));
    expect(await screen.findByText("Could not delete right now.")).toBeInTheDocument();
    expect(useAppStore.getState().portfolios).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it("offers the rebalance the server recommends and applies it through the server", async () => {
    signInAs();
    const rebalanced = { ...PORTFOLIO, name: "Rebalanced" };
    let recommended = true;
    const fetchMock = mockApi({
      "GET /api/portfolios": [PORTFOLIO],
      [`GET /api/portfolio/${PORTFOLIO.portfolio_id}/rebalance`]: () => ({
        portfolio_id: PORTFOLIO.portfolio_id,
        is_rebalance_recommended: recommended,
        previous_regime: "Low-Volatility Bull",
        new_regime: "High-Volatility Bear",
        trigger_reason: "The regime moved to Bear.",
        summary: "",
        items: [],
        estimated_friction_inr: 0,
        friction_bps: 0,
      }),
      [`POST /api/portfolio/${PORTFOLIO.portfolio_id}/rebalance/apply`]: () => {
        recommended = false;
        return rebalanced;
      },
      "POST /api/portfolio/compounding": COMPOUNDING,
    });
    renderPage();
    expect(await screen.findByText("The regime moved to Bear.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Apply Rebalance/i }));
    await waitFor(() => expect(useAppStore.getState().portfolios[0].name).toBe("Rebalanced"));
    expect(callsTo(fetchMock, `POST /api/portfolio/${PORTFOLIO.portfolio_id}/rebalance/apply`)).toHaveLength(1);
    await waitFor(() => expect(screen.queryByText("The regime moved to Bear.")).not.toBeInTheDocument());
  });

  it("projects compounding from the server's valuation when a refresh changes it under the same id", async () => {
    signInAs();
    useAppStore.setState({ portfolios: [realPortfolio], activePortfolioId: "port_real_1" });
    const refreshed = { ...realPortfolio, current_value: 212345 };
    const fetchMock = mockApi({ "GET /api/portfolios": [refreshed], "POST /api/portfolio/compounding": COMPOUNDING });
    renderPage();
    await waitFor(() => expect(callsTo(fetchMock, "POST /api/portfolio/compounding").length).toBeGreaterThan(0));
    await act(async () => {});
    const calls = callsTo(fetchMock, "POST /api/portfolio/compounding");
    expect(calls[calls.length - 1].body.initial_lump_sum).toBe(212345);
  });

  it("follows ticks for a symbol the server swapped in at the same holdings count", async () => {
    const { marketStream } = await import("../../../src/frontend/services/marketStream");
    signInAs();
    useAppStore.setState({ portfolios: [realPortfolio], activePortfolioId: "port_real_1" });
    const swapped = { ...realPortfolio, holdings: [...realPortfolio.holdings.slice(0, 2), { ...DEMO_HOLDINGS[3] }] };
    mockApi({ "GET /api/portfolios": [swapped], "POST /api/portfolio/compounding": COMPOUNDING });
    renderPage();
    const newSymbol = DEMO_HOLDINGS[3].symbol;
    await waitFor(() =>
      expect(useAppStore.getState().portfolios[0].holdings.map((h) => h.symbol)).toContain(newSymbol)
    );

    act(() => {
      marketStream.handleTick({ symbol: newSymbol, price: 999 });
    });
    const held = useAppStore.getState().portfolios[0].holdings.find((h) => h.symbol === newSymbol);
    expect(held?.current_price).toBe(999);
  });

  it("applies live ticks to the latest portfolios without rewriting the device copy on every tick", async () => {
    const { marketStream } = await import("../../../src/frontend/services/marketStream");
    useAppStore.setState({ portfolios: [realPortfolio], activePortfolioId: "port_real_1" });
    localStorage.clear();
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    renderPage();

    // A change made after the page mounted must survive the next tick (no stale snapshot)
    useAppStore.setState((st) => ({ portfolios: st.portfolios.map((p) => ({ ...p, name: "Renamed Goal" })) }));
    const price = 4321;
    act(() => {
      marketStream.handleTick({ symbol: realPortfolio.holdings[0].symbol, price });
    });

    const updated = useAppStore.getState().portfolios[0];
    expect(updated.name).toBe("Renamed Goal");
    expect(updated.holdings[0].current_price).toBe(price);
    expect(setItem.mock.calls.filter(([key]) => key === "quantniti_portfolios")).toHaveLength(0);
    setItem.mockRestore();
  });
});
