import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { WriteReviewModal } from "../../../src/frontend/components/modals/WriteReviewModal";
import { ConceptDetailModal } from "../../../src/frontend/components/modals/ConceptDetailModal";
import { CompetitorBenchmarkModal } from "../../../src/frontend/components/modals/CompetitorBenchmarkModal";
import { OrderSheetModal } from "../../../src/frontend/components/modals/OrderSheetModal";
import { PortfolioReportCard } from "../../../src/frontend/components/modals/PortfolioReportCard";
import { ModalRoot } from "../../../src/frontend/components/modals/ModalRoot";
import { useAppStore } from "../../../src/frontend/store/useAppStore";
import { withRegime } from "../support/withRegime";
import { apiError, callsTo, mockApi } from "../support/mockApi";
import { getDemoPortfolio } from "../../../src/frontend/components/portfolio/demoPortfolioData";

describe("Modals and Overlays Suite", () => {
  beforeEach(() => {
    useAppStore.setState({
      activeModal: null,
      modalPayload: null,
      learnedConcepts: new Set(),
      portfolios: [],
    });
  });

  it("WriteReviewModal renders star selector, claimed return input, and AI verification badge", async () => {
    const fetchMock = mockApi({
      "POST /api/reviews/submit": {
        is_approved: true,
        status: "VERIFIED",
        verification_badge: "AI Fact-Checked & Verified",
        audit_summary: "Claim verified against historical returns.",
      },
    });
    const handleSuccess = vi.fn();
    render(
      <WriteReviewModal
        isOpen={true}
        onClose={() => {}}
        targetType="basket"
        targetId="test_basket"
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByText("Write a Verified Review")).toBeInTheDocument();
    expect(screen.getByText("3-Tier AI Fact-Checking Active")).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText(/Arun M/i);
    const headlineInput = screen.getByPlaceholderText(/Great long-term compounder/i);
    const commentInput = screen.getByPlaceholderText(/Describe investment discipline/i);

    fireEvent.change(nameInput, { target: { value: "Trader Test" } });
    fireEvent.change(headlineInput, { target: { value: "Super solid regime transitions" } });
    fireEvent.change(commentInput, { target: { value: "Drawdown remained within 4% throughout the quarter." } });

    const submitBtn = screen.getByRole("button", { name: /Submit for AI Verification/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("AI Audit Passed & Published!")).toBeInTheDocument();
    });
    const sent = callsTo(fetchMock, "POST /api/reviews/submit")[0].body;
    expect(sent).toMatchObject({ target_type: "basket", target_id: "test_basket", user_name: "Trader Test", rating: 5 });
    // no pre-filled claim goes out unless the reviewer typed one
    expect(sent).not.toHaveProperty("claimed_return_pct");
  });

  it("WriteReviewModal shows the server's reason when a review is refused, and a clear message when the server is down", async () => {
    mockApi({ "POST /api/reviews/submit": apiError(422, "Claimed return does not match history.") });
    render(<WriteReviewModal isOpen={true} onClose={() => {}} targetType="stock" targetId="TCS" />);
    fireEvent.change(screen.getByPlaceholderText(/Arun M/i), { target: { value: "Asha" } });
    fireEvent.change(screen.getByPlaceholderText(/Great long-term compounder/i), { target: { value: "Solid" } });
    fireEvent.change(screen.getByPlaceholderText(/Describe investment discipline/i), { target: { value: "Held for a year." } });
    fireEvent.click(screen.getByRole("button", { name: /Submit for AI Verification/i }));
    expect(await screen.findByText("Claimed return does not match history.")).toBeInTheDocument();
  });

  it("WriteReviewModal cannot be submitted without a target to review", () => {
    render(<WriteReviewModal isOpen={true} onClose={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText(/Describe investment discipline/i), { target: { value: "Held for a year." } });
    expect(screen.getByRole("button", { name: /Submit for AI Verification/i })).toBeDisabled();
  });

  it("ConceptDetailModal renders plain-English definition, analogy, formula, and updates learned toggle", () => {
    const concept = {
      key: "sharpe_ratio",
      title: "Sharpe Ratio",
      category: "Risk",
      explanation: "Measures excess return earned per unit of total risk taken.",
      analogy: "Like miles per gallon for investment returns — how much performance you get per unit of risk fuel consumed.",
      formula: "Sharpe = (Portfolio Return - Risk Free Rate) / Annual Volatility",
    };

    render(<ConceptDetailModal isOpen={true} onClose={() => {}} concept={concept} />);

    expect(screen.getByText("Sharpe Ratio")).toBeInTheDocument();
    expect(screen.getByText(/Measures excess return/i)).toBeInTheDocument();
    expect(screen.getByText(/Like miles per gallon/i)).toBeInTheDocument();
    expect(screen.getByText(/Sharpe = /i)).toBeInTheDocument();

    const toggleBtn = screen.getByRole("button", { name: /Mark as Learned/i });
    fireEvent.click(toggleBtn);

    expect(useAppStore.getState().learnedConcepts.has("sharpe_ratio")).toBe(true);
    expect(screen.getByText(/Marked as Learned/i)).toBeInTheDocument();
  });

  it("CompetitorBenchmarkModal renders comparison matrix and computes fee drag", () => {
    render(<CompetitorBenchmarkModal isOpen={true} onClose={() => {}} />);

    expect(screen.getByText("QuantNiti vs Competitors")).toBeInTheDocument();
    expect(screen.getByText("Dynamic Regime Adaptation")).toBeInTheDocument();
    expect(screen.getByText("Broker-Agnostic 1-Click Order Sheet")).toBeInTheDocument();

    // Fee drag calculator
    expect(screen.getByText(/10-Year Mutual Fund Fee Drag Calculator/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Wealth Siphoned by Fund Fees/i)).toBeInTheDocument();
  });

  it("OrderSheetModal renders Groww text and Zerodha CSV instructions with copy support", () => {
    const portfolio = getDemoPortfolio();
    render(<OrderSheetModal isOpen={true} onClose={() => {}} portfolio={portfolio} />);

    expect(screen.getByText("1-Click Broker Order Sheet")).toBeInTheDocument();
    expect(screen.getByText(/BUY RELIANCE/i)).toBeInTheDocument();

    // Switch to Zerodha Basket CSV
    const zerodhaTab = screen.getByRole("button", { name: /Zerodha Basket CSV/i });
    fireEvent.click(zerodhaTab);

    expect(screen.getByText(/Instrument,Action,Quantity/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download .CSV File/i })).toBeInTheDocument();
  });

  it("PortfolioReportCard renders printable certified audit sheet", () => {
    const portfolio = getDemoPortfolio();
    render(<PortfolioReportCard isOpen={true} onClose={() => {}} portfolio={portfolio} />);

    expect(screen.getByText("QuantNiti Portfolio Audit Card")).toBeInTheDocument();
    expect(screen.getByText(/Certified Strategy/i)).toBeInTheDocument();
    expect(screen.getByText("Algorithmic Trust & Audit Attestation")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Print or Save PDF Report Card/i })).toBeInTheDocument();
  });

  it("ModalRoot dismisses modal on Android back button (popstate) event", () => {
    useAppStore.getState().openModal("competitors");
    render(<MemoryRouter>{withRegime(<ModalRoot />)}</MemoryRouter>);

    expect(screen.getByText("QuantNiti vs Competitors")).toBeInTheDocument();

    // Simulate browser/Android back gesture
    fireEvent(window, new PopStateEvent("popstate", { state: null }));

    expect(useAppStore.getState().activeModal).toBeNull();
  });

  it("ModalRoot: the competitor modal's call to action closes it and opens Grow", async () => {
    const Where = () => <span data-testid="where">{useLocation().pathname}</span>;
    useAppStore.getState().openModal("competitors");
    render(
      <MemoryRouter initialEntries={["/home"]}>
        {withRegime(<ModalRoot />)}
        <Where />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Discover Your Zero-Commission AI Basket/i }));

    expect(screen.getByTestId("where")).toHaveTextContent("/grow");
    expect(useAppStore.getState().activeModal).toBeNull();
  });

  it("ModalRoot: the order sheet exports the real active portfolio, never the demo one", () => {
    const portfolio = { ...getDemoPortfolio(), portfolio_id: "p1", name: "My Goal", holdings: [getDemoPortfolio().holdings[1]] };
    useAppStore.setState({ portfolios: [portfolio], activePortfolioId: "p1" });
    useAppStore.getState().openModal("orderSheet");
    render(<MemoryRouter>{withRegime(<ModalRoot />)}</MemoryRouter>);

    expect(screen.getByText(/BUY TCS/i)).toBeInTheDocument();
    expect(screen.queryByText(/BUY RELIANCE/i)).not.toBeInTheDocument();
  });

  it("ModalRoot: with no portfolio the order sheet shows nothing rather than demo orders", () => {
    useAppStore.getState().openModal("orderSheet");
    render(<MemoryRouter>{withRegime(<ModalRoot />)}</MemoryRouter>);
    expect(screen.queryByText(/BUY RELIANCE/i)).not.toBeInTheDocument();
    expect(screen.queryByText("1-Click Broker Order Sheet")).not.toBeInTheDocument();
  });
});
