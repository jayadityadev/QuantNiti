import React, { useState, useEffect, useRef } from "react";
import { Bot, Send, User, Sparkles, AlertCircle, ExternalLink } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { getChatStatus, sendChatMessage } from "../../api/endpoints";
import { useAction } from "../../hooks/useAction";
import { useApi } from "../../hooks/useApi";
import { selectActivePortfolio, useAppStore } from "../../store/useAppStore";
import { useRegime } from "../../context/RegimeContext";
import { IconTile } from "../ui";
import { ChatMarkdown } from "./ChatMarkdown";

interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  sources?: string[];
  timestamp: string;
}

interface NitiBotModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SUGGESTIONS = [
  "What is our active market regime?",
  "Why is my portfolio rebalance recommended?",
  "Explain my ESG Conscience score",
  "How does 10Y compounding beat Bank FD?",
];

export const NitiBotModal: React.FC<NitiBotModalProps> = ({ isOpen, onClose }) => {
  const currentBasket = useAppStore((state) => state.currentBasket);
  const nitibotSessionId = useAppStore((state) => state.nitibotSessionId);
  const activePortfolio = useAppStore(selectActivePortfolio);
  const { regime } = useRegime();
  const status = useApi(getChatStatus, [isOpen], { enabled: isOpen });
  const chat = useAction((query: string, signal) =>
    sendChatMessage(
      {
        message: query,
        session_id: nitibotSessionId,
        context: {
          ...(regime ? { regime } : {}),
          ...(currentBasket ? { basket: currentBasket, basket_id: currentBasket.basket_id } : {}),
          ...(activePortfolio
            ? {
                portfolio: {
                  portfolio_id: activePortfolio.portfolio_id,
                  name: activePortfolio.name,
                  initial_capital: activePortfolio.initial_capital,
                  cash: activePortfolio.cash,
                  current_value: activePortfolio.current_value,
                  total_pnl: activePortfolio.total_pnl,
                  total_pnl_pct: activePortfolio.total_pnl_pct,
                  risk_persona: activePortfolio.risk_persona,
                  horizon: activePortfolio.horizon,
                  holdings: activePortfolio.holdings,
                },
                portfolio_value: activePortfolio.current_value,
              }
            : {}),
        },
      },
      signal
    )
  );
  const isLoading = chat.loading;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Hello! I am NitiBot, your AI quantitative portfolio assistant. Ask me anything about current market regimes, your asset allocations, or compounding strategies.",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === "function") {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    const response = await chat.run(query);
    if (response) {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot_${Date.now()}`,
          sender: "bot",
          text: response.reply,
          sources: response.sources,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    }
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <IconTile>
            <Bot className="w-4 h-4" aria-hidden="true" />
          </IconTile>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display font-semibold text-ink text-base">NitiBot AI</span>
              {status.data?.available ? (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-profit-dim text-profit font-semibold">
                  Online
                </span>
              ) : status.data || status.error ? (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-warning-subtle text-warning font-semibold">
                  {status.error ? "Offline" : "Unavailable"}
                </span>
              ) : null}
            </div>
            <p className="text-[11px] text-ink-muted">Real-time Grounded Quantitative Assistant</p>
          </div>
        </div>
      }
      className="max-h-[90vh]"
    >
      <div className="flex flex-col h-[60vh] -mx-2 -mb-2">
        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.sender === "bot" && (
                <div className="w-7 h-7 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0 mt-1">
                  <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-card p-3.5 text-xs leading-relaxed ${
                  msg.sender === "user"
                    ? "bg-accent text-accent-ink rounded-br-none"
                    : "bg-paper-2 text-ink rounded-bl-none"
                }`}
              >
                {msg.sender === "bot" ? <ChatMarkdown text={msg.text} /> : <p className="whitespace-pre-wrap">{msg.text}</p>}

                {/* Grounding citations */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-rule flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-ink-muted font-semibold">Sources:</span>
                    {msg.sources.map((src, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-accent-dim text-accent font-medium"
                      >
                        <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                        {src}
                      </span>
                    ))}
                  </div>
                )}

                <span
                  className={`block text-[10px] text-right mt-1 font-mono num ${
                    msg.sender === "user" ? "text-accent-ink/80" : "text-ink-muted"
                  }`}
                >
                  {msg.timestamp}
                </span>
              </div>

              {msg.sender === "user" && (
                <div className="w-7 h-7 rounded-input bg-paper-3 flex items-center justify-center text-ink-2 shrink-0 mt-1">
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}

          {/* Typing indicator (smooth opacity pulse, zero bounce) */}
          {isLoading && (
            <div className="flex gap-2.5 items-center">
              <div className="w-7 h-7 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
                <Bot className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <div className="bg-paper-2 rounded-card px-4 py-2.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-accent motion-safe:animate-pulse"
                  style={{ animationDelay: "150ms" }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-accent motion-safe:animate-pulse"
                  style={{ animationDelay: "300ms" }}
                />
                <span className="text-[11px] text-ink-muted ml-1">Analyzing portfolio data…</span>
              </div>
            </div>
          )}

          {chat.error && (
            <div role="alert" className="p-3 rounded-input bg-loss-dim text-loss text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{chat.error.message}</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggestion Chips */}
        <div className="p-2.5 border-t border-rule bg-paper-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <Sparkles className="w-3.5 h-3.5 text-accent shrink-0 ml-1" aria-hidden="true" />
            {SUGGESTIONS.map((sug, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSendMessage(sug)}
                disabled={isLoading}
                className="whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] bg-[var(--bg-card)] hover:bg-accent-dim active:scale-[0.985] border border-rule text-ink-2 hover:text-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {sug}
              </button>
            ))}
          </div>
        </div>

        {/* Input & Send Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="p-3 bg-[var(--bg-card)] border-t border-rule flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            maxLength={4000}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about regimes, stocks, rebalancing..."
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 rounded-input bg-paper-2 border border-rule text-ink placeholder:text-ink-muted text-xs focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label="Send message"
            className="p-2.5 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-input bg-accent hover:bg-accent-hover active:scale-95 text-accent-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </ModalSheet>
  );
};
