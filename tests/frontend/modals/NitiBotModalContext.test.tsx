import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import { NitiBotModal } from "../../../src/frontend/components/modals/NitiBotModal";
import { useAppStore } from "../../../src/frontend/store/useAppStore";
import { callsTo, mockApi } from "../support/mockApi";
import { BASKET, PORTFOLIO, REGIME } from "../support/fixtures";
import { withRegime } from "../support/withRegime";
import type { ChatMessageResponse, ChatStatusResponse } from "../../../src/frontend/api/types";

const STATUS: ChatStatusResponse = { available: true, model: "gemini-2.5-flash" };
const REPLY: ChatMessageResponse = {
  reply: "Your Aggressive 12M basket has ₹2,00,000 target capital.",
  sources: ["AI Portfolio Basket Engine (Hierarchical Risk Parity)"],
  session_id: "sess-ctx",
};

describe("NitiBotModal P0-2 RAG context payload", () => {
  beforeEach(() => {
    const basket200k = {
      ...BASKET,
      basket_id: "basket_200k",
      capital: 200000,
      horizon: "12M",
      risk_persona: "Aggressive" as const,
      total_invested: 195000,
      unallocated_cash: 5000,
    };
    const portfolio215k = {
      ...PORTFOLIO,
      portfolio_id: "port_215k",
      name: "My Growth Goal",
      initial_capital: 200000,
      current_value: 215000,
      total_pnl: 15000,
      total_pnl_pct: 7.5,
      risk_persona: "Aggressive" as const,
      horizon: "12M",
    };

    useAppStore.setState({
      currentBasket: basket200k,
      portfolios: [portfolio215k],
      activePortfolioId: portfolio215k.portfolio_id,
    });
  });

  it("sends structured regime, basket, and portfolio objects in POST /api/chat context", async () => {
    const fetchMock = mockApi({
      "GET /api/regime/current": REGIME,
      "GET /api/chat/status": STATUS,
      "POST /api/chat": REPLY,
    });

    render(withRegime(<NitiBotModal isOpen={true} onClose={() => {}} />));
    await screen.findByText("Online");

    fireEvent.change(screen.getByPlaceholderText(/Ask about regimes/i), {
      target: { value: "What is my basket capital?" },
    });
    fireEvent.click(screen.getByLabelText("Send message"));

    await waitFor(() => {
      expect(callsTo(fetchMock, "POST /api/chat").length).toBe(1);
    });

    const sentBody = callsTo(fetchMock, "POST /api/chat")[0].body;
    expect(sentBody.context).toMatchObject({
      regime: expect.objectContaining({ regime: REGIME.regime }),
      basket: expect.objectContaining({
        basket_id: "basket_200k",
        capital: 200000,
        horizon: "12M",
      }),
      portfolio: expect.objectContaining({
        current_value: 215000,
      }),
    });
  });
});
