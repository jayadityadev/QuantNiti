import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { PortfolioPage } from "../../../src/frontend/pages/PortfolioPage";
import { useAppStore } from "../../../src/frontend/store/useAppStore";
import { DEMO_HOLDINGS } from "../../../src/frontend/components/portfolio/demoPortfolioData";
import type { CompoundingResponse } from "../../../src/frontend/api/types";
import { callsTo, mockApi } from "../support/mockApi";
import { PORTFOLIO } from "../support/fixtures";
import { signInAs } from "../support/auth";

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

const initialPortfolio = {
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
};

const rebalancedPortfolio = {
  ...initialPortfolio,
  cash: 5000,
  invested_capital: 199500,
  current_value: 204500,
  total_pnl: 4500,
  total_pnl_pct: 2.25,
};

describe("PortfolioPage rebalance compounding refresh (P0-1.6)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    useAppStore.setState({
      isOnboarded: true,
      portfolios: [],
      activePortfolioId: null,
      activeModal: null,
      modalPayload: null,
    });
  });

  it("refreshes compounding projection with post-rebalance current_value after Apply Rebalance", async () => {
    signInAs();
    let rebalanced = false;
    const fetchMock = mockApi({
      "GET /api/portfolios": () => (rebalanced ? [rebalancedPortfolio] : [initialPortfolio]),
      "GET /api/portfolio/port_real_1/rebalance": () => ({
        portfolio_id: "port_real_1",
        is_rebalance_recommended: !rebalanced,
        previous_regime: "Low-Volatility Bull",
        new_regime: "High-Volatility Bear",
        trigger_reason: "Macro regime shifted from 'Low-Volatility Bull' to 'High-Volatility Bear'.",
        summary: "Defensive tilt",
        items: [],
        estimated_friction_inr: 500,
        friction_bps: 24.4,
      }),
      "POST /api/portfolio/port_real_1/rebalance/apply": () => {
        rebalanced = true;
        return rebalancedPortfolio;
      },
      "POST /api/portfolio/compounding": COMPOUNDING,
    });

    render(
      <MemoryRouter>
        <PortfolioPage />
      </MemoryRouter>
    );

    const applyBtn = await screen.findByRole("button", { name: /Apply Rebalance/i });
    await waitFor(() => {
      expect(callsTo(fetchMock, "POST /api/portfolio/compounding").length).toBeGreaterThanOrEqual(1);
    });
    const beforeCalls = callsTo(fetchMock, "POST /api/portfolio/compounding").length;

    fireEvent.click(applyBtn);

    await waitFor(
      () => {
        const compoundingCalls = callsTo(fetchMock, "POST /api/portfolio/compounding");
        expect(compoundingCalls.length).toBeGreaterThan(beforeCalls);
        const lastBody = compoundingCalls[compoundingCalls.length - 1].body as Record<string, unknown>;
        expect(lastBody.initial_lump_sum).toBe(204500);
      },
      { timeout: 1000 }
    );
  });
});
