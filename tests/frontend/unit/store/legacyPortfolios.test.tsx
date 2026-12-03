import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { PORTFOLIO } from "../../support/fixtures";

/** The Grow fallback a144745 saved when activation failed: invented, with day_pnl_pct instead of pnl_1d_pct. */
const LEGACY_GROW_FALLBACK = {
  portfolio_id: "port_1764730000000",
  name: "AI Basket (Balanced)",
  initial_capital: 50000,
  current_value: 50000,
  total_pnl: 0,
  total_pnl_pct: 0,
  day_pnl: 0,
  day_pnl_pct: 0,
  holdings: [{ symbol: "RELIANCE", weight: 0.3 }],
  risk_persona: "Balanced",
  horizon: "6M",
  created_at: "2026-11-01T10:00:00Z",
};

/** A goal a144745 created on the device, filled with demo-priced holdings and an invented 0.8% day. */
const LEGACY_DEMO_GOAL = {
  ...PORTFOLIO,
  portfolio_id: "port_1764730000001",
  name: "Old goal",
  pnl_1d_pct: 0.8,
  current_regime: "BULL_TRENDING",
};

const DEVICE_GOAL = { ...PORTFOLIO, portfolio_id: "local_1764730000002", name: "Cash goal", holdings: [] };

async function freshStore(saved: unknown[]) {
  localStorage.clear();
  localStorage.setItem("quantniti_portfolios", JSON.stringify(saved));
  localStorage.setItem("quantniti_active_portfolio_id", (saved[0] as { portfolio_id: string }).portfolio_id);
  vi.resetModules();
  return import("../../../../src/frontend/store/useAppStore");
}

describe("portfolios saved by earlier builds", () => {
  beforeEach(() => localStorage.clear());

  it("drops invented legacy records and keeps server and device-goal portfolios", async () => {
    const { useAppStore } = await freshStore([LEGACY_GROW_FALLBACK, LEGACY_DEMO_GOAL, PORTFOLIO, DEVICE_GOAL]);
    expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual([
      PORTFOLIO.portfolio_id,
      DEVICE_GOAL.portfolio_id,
    ]);
  });

  it("Home renders instead of crashing when the active record is a legacy fallback", async () => {
    await freshStore([LEGACY_GROW_FALLBACK]);
    const { AdaptiveHomeCard } = await import("../../../../src/frontend/components/home/AdaptiveHomeCard");
    render(
      <MemoryRouter>
        <AdaptiveHomeCard />
      </MemoryRouter>
    );
    expect(screen.queryByTestId("portfolio-snapshot-card")).not.toBeInTheDocument();
    expect(screen.getByText(/Start Your Investment Journey/i)).toBeInTheDocument();
  });
});
