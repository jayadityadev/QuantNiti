import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "../../../../src/frontend/App";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";
import { PORTFOLIO } from "../../../frontend/support/fixtures";

vi.mock("framer-motion", async () => {
  const actual = await vi.importActual("framer-motion");
  return {
    ...actual,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    useReducedMotion: () => true,
    motion: {
      div: ({ children, className, onClick, ...props }: any) => (
        <div className={className} onClick={onClick} {...props}>
          {children}
        </div>
      ),
      button: ({ children, className, onClick, ...props }: any) => (
        <button className={className} onClick={onClick} {...props}>
          {children}
        </button>
      ),
      section: ({ children, className, initial, animate, exit, transition, ...props }: any) => (
        <section className={className} {...props}>
          {children}
        </section>
      ),
      path: ({ initial, animate, transition, ...props }: any) => <path {...props} />,
      aside: ({ children, className, ...props }: any) => (
        <aside className={className} {...props}>
          {children}
        </aside>
      ),
      span: ({ children, className, ...props }: any) => (
        <span className={className} {...props}>
          {children}
        </span>
      ),
      header: ({ children, className, ...props }: any) => (
        <header className={className} {...props}>
          {children}
        </header>
      ),
    },
  };
});

describe("Quarantined: Home Tab Intelligence Seam (coarse global.fetch mock)", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.location.hash = "";
    vi.restoreAllMocks();

    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: async () => ({}),
      })
    );

    localStorage.setItem("quantniti_onboarded", "true");
    useAppStore.setState({ isOnboarded: true, portfolios: [], activePortfolioId: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Market Pulse, Regime Radar, and switches Adaptive Card based on portfolio state", async () => {
    const { unmount } = render(<App />);

    expect(await screen.findByTestId("market-pulse-card")).toBeInTheDocument();
    expect(screen.getByText(/NIFTY 50/i)).toBeInTheDocument();
    expect(screen.getByText(/Regime Radar/i)).toBeInTheDocument();
    expect(screen.getByText(/Start Your Investment Journey/i)).toBeInTheDocument();
    expect(screen.queryByTestId("portfolio-snapshot-card")).not.toBeInTheDocument();

    unmount();

    useAppStore.setState({
      portfolios: [
        {
          ...PORTFOLIO,
          portfolio_id: "port_active_1",
          name: "Virtual Paper Basket",
          current_value: 54500,
          invested_capital: 50000,
          total_pnl: 4500,
          total_pnl_pct: 9.0,
          pnl_1d: 250,
          pnl_1d_pct: 0.5,
          benchmark_comparison: { portfolio_return_pct: 0, nifty_return_pct: 0, bank_fd_return_pct: 0, alpha_vs_nifty: 4.2, alpha_vs_fd: 0 },
        },
      ],
      activePortfolioId: "port_active_1",
    });

    render(<App />);
    expect(await screen.findByTestId("portfolio-snapshot-card")).toBeInTheDocument();
    expect(screen.getByText(/Overall P&L/i)).toBeInTheDocument();
    expect(screen.queryByText(/Start Your Investment Journey/i)).not.toBeInTheDocument();
  });
});
