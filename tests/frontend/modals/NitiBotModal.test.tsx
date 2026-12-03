import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import { NitiBotModal } from "../../../src/frontend/components/modals/NitiBotModal";
import { useAppStore } from "../../../src/frontend/store/useAppStore";
import { apiError, callsTo, mockApi, mockApiOffline } from "../support/mockApi";
import { REGIME } from "../support/fixtures";
import { withRegime } from "../support/withRegime";
import type { ChatMessageResponse, ChatStatusResponse } from "../../../src/frontend/api/types";

const STATUS: ChatStatusResponse = { available: true, model: "gemini" };
const REPLY: ChatMessageResponse = {
  reply: "Market is currently Bull Trending with 14% volatility.",
  sources: ["NIFTY 50 Daily", "QuantNiti Regime Engine"],
  session_id: "test-sess",
};

const renderBot = () => render(withRegime(<NitiBotModal isOpen={true} onClose={() => {}} />));

function ask(text: string) {
  fireEvent.change(screen.getByPlaceholderText(/Ask about regimes/i), { target: { value: text } });
  fireEvent.click(screen.getByLabelText("Send message"));
}

describe("NitiBotModal", () => {
  beforeEach(() => {
    useAppStore.setState({ currentBasket: null, portfolios: [], activePortfolioId: null });
    mockApi({
      "GET /api/regime/current": REGIME,
      "GET /api/chat/status": STATUS,
      "POST /api/chat": REPLY,
    });
  });

  it("renders the welcome message and suggestion chips, and shows Online once the server says the bot is available", async () => {
    renderBot();
    expect(screen.getByText("NitiBot AI")).toBeInTheDocument();
    expect(screen.getByText(/Hello! I am NitiBot/i)).toBeInTheDocument();
    expect(screen.getByText("What is our active market regime?")).toBeInTheDocument();
    expect(await screen.findByText("Online")).toBeInTheDocument();
  });

  it("says Offline, not Online, when the status request cannot reach the server", async () => {
    mockApiOffline();
    renderBot();
    expect(await screen.findByText("Offline")).toBeInTheDocument();
    expect(screen.queryByText("Online")).not.toBeInTheDocument();
  });

  it("says Unavailable when the server reports the assistant as not available", async () => {
    mockApi({ "GET /api/regime/current": REGIME, "GET /api/chat/status": { available: false, model: "none" } });
    renderBot();
    expect(await screen.findByText("Unavailable")).toBeInTheDocument();
  });

  it("sends the question and shows the reply with its sources; the send button is disabled meanwhile", async () => {
    const fetchMock = mockApi({
      "GET /api/regime/current": REGIME,
      "GET /api/chat/status": STATUS,
      "POST /api/chat": () => new Promise((resolve) => setTimeout(() => resolve(REPLY), 50)),
    });
    renderBot();

    const sendBtn = screen.getByLabelText("Send message");
    expect(sendBtn).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(/Ask about regimes/i), { target: { value: "Tell me about my risk" } });
    expect(sendBtn).not.toBeDisabled();
    fireEvent.click(sendBtn);

    expect(screen.getByText("Tell me about my risk")).toBeInTheDocument();
    expect(sendBtn).toBeDisabled();

    expect(await screen.findByText(REPLY.reply)).toBeInTheDocument();
    expect(screen.getByText("NIFTY 50 Daily")).toBeInTheDocument();
    expect(callsTo(fetchMock, "POST /api/chat")[0].body).toMatchObject({ message: "Tell me about my risk" });
  });

  it("shows the reply's markdown as formatted text, not raw asterisks", async () => {
    mockApi({
      "GET /api/regime/current": REGIME,
      "GET /api/chat/status": STATUS,
      "POST /api/chat": { ...REPLY, reply: "The **market regime** is *Sideways*.\n\n- low drift\n- calm VIX" },
    });
    renderBot();
    ask("What is the regime?");
    const strong = await screen.findByText("market regime");
    expect(strong.tagName).toBe("STRONG");
    expect(screen.getByText("Sideways").tagName).toBe("EM");
    expect(screen.getByText("low drift").tagName).toBe("LI");
    expect(screen.queryByText(/\*\*/)).not.toBeInTheDocument();
  });

  it("shows why the question failed, without blaming a missing API key, when the server is down", async () => {
    mockApi({
      "GET /api/regime/current": REGIME,
      "GET /api/chat/status": STATUS,
      "POST /api/chat": () => Promise.reject(new TypeError("Failed to fetch")),
    });
    renderBot();
    ask("Hello");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Can't reach the QuantNiti server");
    expect(alert).not.toHaveTextContent(/GEMINI/i);
  });

  it("shows the server's own message when it refuses the question", async () => {
    mockApi({
      "GET /api/regime/current": REGIME,
      "GET /api/chat/status": STATUS,
      "POST /api/chat": apiError(503, "The assistant is not configured."),
    });
    renderBot();
    ask("Hello");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("The assistant is not configured."));
  });
});
