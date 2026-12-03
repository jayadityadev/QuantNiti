import { render, screen } from "@testing-library/react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { PortfolioHeroCard } from "../../../src/frontend/components/portfolio/PortfolioHeroCard";
import { useAppStore } from "../../../src/frontend/store/useAppStore";
import { getDemoPortfolio } from "../../../src/frontend/components/portfolio/demoPortfolioData";

describe("PortfolioHeroCard", () => {
  it("renders demo badge and core metrics in demo mode", () => {
    const demo = getDemoPortfolio();
    render(<PortfolioHeroCard portfolio={demo} isDemo={true} />);

    // Demo badge
    expect(screen.getByText(/DEMO PREVIEW/i)).toBeInTheDocument();

    // Value headers
    expect(screen.getByText(/Current Value/i)).toBeInTheDocument();
    expect(screen.getByText(/1D Returns/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Returns/i)).toBeInTheDocument();

    // Verify alpha tag
    expect(screen.getByText(/Alpha vs NIFTY/i)).toBeInTheDocument();
  });

  it("renders real portfolio data without demo badge when isDemo is false", () => {
    const demo = getDemoPortfolio();
    render(<PortfolioHeroCard portfolio={demo} isDemo={false} />);

    expect(screen.queryByText(/DEMO PREVIEW/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Current Value/i)).toBeInTheDocument();
  });

  describe("real portfolios", () => {
    beforeEach(() => {
      // Wednesday 11 March 2026, 11:30 IST: market hours
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(Date.UTC(2026, 2, 11, 6, 0, 0)));
      useAppStore.setState({ lastTickTimestamp: null, isResyncing: false });
    });
    afterEach(() => vi.useRealTimers());

    it("says alpha is not available when the portfolio has no benchmark comparison", () => {
      const portfolio = { ...getDemoPortfolio(), benchmark_comparison: null };
      render(<PortfolioHeroCard portfolio={portfolio} isDemo={false} />);
      expect(screen.getByText("Not available")).toBeInTheDocument();
      expect(screen.queryByText("+2.84%")).not.toBeInTheDocument();
    });

    it("says alpha is not available for a portfolio created today, which the server sends with a null alpha", () => {
      const demo = getDemoPortfolio();
      const portfolio = {
        ...demo,
        benchmark_comparison: { ...demo.benchmark_comparison!, nifty_return_pct: null, alpha_vs_nifty: null },
      };
      render(<PortfolioHeroCard portfolio={portfolio} isDemo={false} />);
      expect(screen.getByText("Not available")).toBeInTheDocument();
    });

    it("shows Live stream only once ticks are arriving, and Not live otherwise", () => {
      const portfolio = getDemoPortfolio();
      const { unmount } = render(<PortfolioHeroCard portfolio={portfolio} isDemo={false} />);
      expect(screen.getByText("Not live")).toBeInTheDocument();
      expect(screen.queryByText("Live stream")).not.toBeInTheDocument();
      unmount();

      useAppStore.setState({ lastTickTimestamp: Date.now() });
      render(<PortfolioHeroCard portfolio={portfolio} isDemo={false} />);
      expect(screen.getByText("Live stream")).toBeInTheDocument();
    });

    it("drops Live stream when the last tick is stale or the stream is resyncing", () => {
      const portfolio = getDemoPortfolio();
      useAppStore.setState({ lastTickTimestamp: Date.now() - 120_000 });
      const { unmount } = render(<PortfolioHeroCard portfolio={portfolio} isDemo={false} />);
      expect(screen.getByText("Not live")).toBeInTheDocument();
      unmount();

      useAppStore.setState({ lastTickTimestamp: Date.now(), isResyncing: true });
      render(<PortfolioHeroCard portfolio={portfolio} isDemo={false} />);
      expect(screen.getByText("Not live")).toBeInTheDocument();
    });
  });
});
