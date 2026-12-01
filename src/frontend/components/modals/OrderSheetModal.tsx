import React, { useState } from "react";
import { FileText, Copy, Check, Download } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";
import { PortfolioData } from "../portfolio/demoPortfolioData";
import { calculateIndianStatutoryFriction } from "../../utils/friction";

interface OrderSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  portfolio: PortfolioData | null;
}

export const OrderSheetModal: React.FC<OrderSheetModalProps> = ({
  isOpen,
  onClose,
  portfolio,
}) => {
  const [activeTab, setActiveTab] = useState<"zerodha" | "groww">("groww");
  const [isCopied, setIsCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  if (!portfolio) return null;

  // Calculate pre-trade statutory friction and impact breakdown
  const friction = calculateIndianStatutoryFriction(
    portfolio.holdings.map((h) => ({
      symbol: h.symbol,
      action: "BUY",
      shares: h.shares,
      price: h.current_price,
      liquidityTier: "large",
    }))
  );

  // Generate copyable text
  const growwText = portfolio.holdings
    .map(
      (h) =>
        `BUY ${h.symbol} | Qty: ${h.shares} | Est Price: ₹${h.current_price} | CNC MARKET`
    )
    .join("\n");

  const zerodhaCsv = [
    "Instrument,Action,Quantity,Price,OrderType,Product",
    ...portfolio.holdings.map(
      (h) => `${h.symbol},BUY,${h.shares},${h.current_price},MARKET,CNC`
    ),
  ].join("\n");

  const handleCopy = async () => {
    const textToCopy = activeTab === "groww" ? growwText : zerodhaCsv;
    setCopyError(null);
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(textToCopy);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 1800);
      } catch (err: unknown) {
        setIsCopied(false);
        const message = err instanceof Error && err.message ? `Copy failed: ${err.message}` : "Copy failed";
        setCopyError(message);
      }
    }
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([zerodhaCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `quantniti_orders_${portfolio.name.replace(/\s+/g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <FileText className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-ink text-base">
              1-Click Broker Order Sheet
            </h3>
            <p className="text-[11px] text-ink-muted">
              Execute in your own Zerodha or Groww account
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-4 pt-1">
        {copyError && (
          <div role="alert" className="p-3 rounded-input bg-loss-dim text-loss text-xs font-medium">
            {copyError}
          </div>
        )}

        {/* Tab switcher: Groww text vs Zerodha CSV */}
        <div className="flex p-1 rounded-input bg-paper-2 text-xs gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("groww")}
            className={`flex-1 py-2 rounded-[6px] font-display font-medium whitespace-nowrap active:scale-[0.985] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              activeTab === "groww"
                ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink shadow-card"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Groww Clipboard Text
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("zerodha")}
            className={`flex-1 py-2 rounded-[6px] font-display font-medium whitespace-nowrap active:scale-[0.985] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              activeTab === "zerodha"
                ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink shadow-card"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Zerodha Basket CSV
          </button>
        </div>

        {/* Order Preview Code Block */}
        <div className="relative rounded-card bg-paper-2 p-3.5 text-xs text-ink max-h-48 overflow-y-auto">
          <pre className="whitespace-pre-wrap leading-relaxed text-[11px] font-mono">
            {activeTab === "groww" ? growwText : zerodhaCsv}
          </pre>
        </div>

        {/* Pre-Trade Statutory Friction & Tax Breakdown */}
        <div
          data-testid="statutory-friction-breakdown"
          className="p-3.5 rounded-card bg-paper-2 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink font-mono num">
              {friction.frictionSummary}
            </span>
            <span className="text-xs font-medium text-warning whitespace-nowrap">
              <span className="font-mono num font-semibold">
                {friction.frictionBps.toFixed(1)}
              </span>{" "}
              bps drag
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-input bg-[var(--bg-card)]">
              <span className="text-ink-muted block text-[10px]">STT (0.1%)</span>
              <span className="font-semibold text-ink font-mono num">
                ₹{Math.round(friction.stt).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="p-2.5 rounded-input bg-[var(--bg-card)]">
              <span className="text-ink-muted block text-[10px]">Stamp (0.015%)</span>
              <span className="font-semibold text-ink font-mono num">
                ₹{Math.round(friction.stampDuty).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="p-2.5 rounded-input bg-[var(--bg-card)]">
              <span className="text-ink-muted block text-[10px]">GST (18%)</span>
              <span className="font-semibold text-ink font-mono num">
                ₹{Math.round(friction.gst).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="p-2.5 rounded-input bg-[var(--bg-card)]">
              <span className="text-ink-muted block text-[10px]">Slippage (5 bps)</span>
              <span className="font-semibold text-ink font-mono num">
                ₹{Math.round(friction.slippage).toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-ink-muted leading-tight">
            Frequent rebalancing eats retail alpha through non-recoverable statutory drag.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <PrimaryButton
            onClick={handleCopy}
            icon={
              isCopied ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )
            }
          >
            {isCopied ? "Copied to Clipboard!" : "Copy Order Instructions"}
          </PrimaryButton>

          {activeTab === "zerodha" && (
            <GhostButton
              onClick={handleDownloadCsv}
              icon={<Download className="w-4 h-4" aria-hidden="true" />}
            >
              Download .CSV File
            </GhostButton>
          )}
        </div>
      </div>
    </ModalSheet>
  );
};
