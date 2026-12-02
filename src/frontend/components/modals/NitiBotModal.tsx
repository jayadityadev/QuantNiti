import React, { useState, useEffect, useRef } from "react";
import { Bot, Send, User, Sparkles, AlertCircle, ExternalLink } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { apiUrl } from "../../config";
import { useAbortableRequest } from "../../hooks/useAbortableRequest";
import { useAppStore } from "../../store/useAppStore";
import { useRegime } from "../../context/RegimeContext";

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

interface ChatResponsePayload {
  reply?: string;
  sources?: string[];
}

interface ChatStatusPayload {
  available?: boolean;
}

const SUGGESTIONS = [
  "What is our active market regime?",
  "Why is my portfolio rebalance recommended?",
  "Explain my ESG Conscience score",
  "How does 10Y compounding beat Bank FD?",
];

export const NitiBotModal: React.FC<NitiBotModalProps> = ({ isOpen, onClose }) => {
  const { currentBasket, activePortfolio, nitibotSessionId } = useAppStore();
  const { regime } = useRegime();
  const { request, isLoading } = useAbortableRequest();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Hello! I am NitiBot, your AI quantitative portfolio assistant. Ask me anything about current market regimes, your asset allocations, or compounding strategies.",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      fetch(apiUrl("/api/chat/status"))
        .then((res) => (res.ok ? (res.json() as Promise<ChatStatusPayload>) : null))
        .then((data) => {
          if (data && typeof data.available === "boolean") {
            setIsOnline(data.available);
          }
        })
        .catch(() => {
          // Keep resilient
        });
    }
  }, [isOpen]);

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
    setErrorMessage(null);

    try {
      const response = (await request("nitibot-chat", apiUrl("/api/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: query,
          session_id: nitibotSessionId,
          context: {
            regime: regime?.regime,
            basket_id: currentBasket?.basket_id,
            portfolio_value: activePortfolio?.current_value,
          },
        }),
      })) as ChatResponsePayload | null;

      if (response && response.reply) {
        const botMsg: ChatMessage = {
          id: `bot_${Date.now()}`,
          sender: "bot",
          text: response.reply,
          sources: response.sources,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setMessages((prev) => [...prev, botMsg]);
      }
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      if (!isAbort) {
        setErrorMessage(
          "Unable to connect to NitiBot right now. Please verify GEMINI_API_KEY is configured in your environment."
        );
      }
    }
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Bot className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display font-semibold text-ink text-base">NitiBot AI</span>
              {isOnline ? (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-profit-dim text-profit font-semibold">
                  Online
                </span>
              ) : (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-warning-subtle text-warning font-semibold">
                  Key Required
                </span>
              )}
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
                <p className="whitespace-pre-wrap">{msg.text}</p>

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

          {errorMessage && (
            <div role="alert" className="p-3 rounded-input bg-loss-dim text-loss text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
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
