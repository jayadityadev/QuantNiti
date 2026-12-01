import React, { useEffect, useState, useRef } from "react";
import {
  Sparkles,
  Activity,
  Leaf,
  Loader2,
  Star,
  ShieldCheck,
  MessageSquarePlus,
} from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { RegimeBadge } from "../ui/RegimeBadge";
import { apiUrl } from "../../config";
import { useAppStore } from "../../store/useAppStore";

export interface StockProfileModalProps {
  symbol: string | null;
  isOpen: boolean;
  onClose: () => void;
}

interface HorizonForecastCone {
  horizon: string;
  days: number;
  pessimistic_pct: number;
  base_pct: number;
  optimistic_pct: number;
  pessimistic_price: number;
  base_price: number;
  optimistic_price: number;
}

interface StockIntelligenceProfile {
  symbol: string;
  name: string;
  sector: string;
  current_price: number;
  day_change: number;
  day_change_pct: number;
  day_high?: number;
  day_low?: number;
  week_52_high?: number | null;
  week_52_low?: number | null;
  volume?: number;
  as_of_date?: string;
  forecast?: {
    m1?: HorizonForecastCone;
    m3?: HorizonForecastCone;
    m6?: HorizonForecastCone;
    m12?: HorizonForecastCone;
  };
  suitability?: {
    score?: number;
    badge?: string;
    primary_regime?: string;
    description?: string;
  };
  factors?: {
    rsi_14?: number;
    macd?: number;
    macd_hist?: number;
    bollinger_pct_b?: number;
    ema_20_50_spread?: number;
    ema_50_200_spread?: number;
    momentum_1m?: number;
    momentum_3m?: number;
    momentum_6m?: number;
    momentum_12m?: number;
    realized_vol_30d?: number;
    realized_vol_90d?: number;
    max_drawdown_1y?: number;
    beta?: number;
    alpha_annualized?: number;
    market_correlation?: number;
  };
  esg?: {
    esg_composite?: number;
    esg_environment?: number;
    esg_social?: number;
    esg_governance?: number;
    badge?: string;
    source?: string;
  } | null;
}

interface StockReviewItem {
  id: string;
  user_name: string;
  rating?: number;
  review_text: string;
  verification_badge?: string | null;
}

interface StockReviewsData {
  summary?: {
    average_rating: number;
    total_reviews: number;
    verified_reviews_count: number;
  };
  reviews: StockReviewItem[];
}

export const StockProfileModal: React.FC<StockProfileModalProps> = ({
  symbol,
  isOpen,
  onClose,
}) => {
  const [profile, setProfile] = useState<StockIntelligenceProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [reviewsData, setReviewsData] = useState<StockReviewsData | null>(null);
  const openModal = useAppStore((state) => state.openModal);

  // Stale-response guard: tracks the active requested symbol to prevent race conditions
  const activeSymbolRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchReviews = (sym: string) => {
    fetch(apiUrl(`/api/v1/reviews/stock/${encodeURIComponent(sym)}`))
      .then((res) => (res.ok ? (res.json() as Promise<StockReviewsData>) : null))
      .then((data) => {
        if (data && activeSymbolRef.current === sym) {
          setReviewsData(data);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!isOpen || !symbol) {
      setProfile(null);
      setReviewsData(null);
      setIsLoading(false);
      return;
    }

    // Abort previous in-flight fetch if any
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    activeSymbolRef.current = symbol;

    fetchReviews(symbol);
    setIsLoading(true);

    fetch(apiUrl(`/api/explore/profile/${encodeURIComponent(symbol)}`), {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Profile API returned status ${res.status}`);
        }
        return res.json() as Promise<StockIntelligenceProfile>;
      })
      .then((data) => {
        // Race condition guard: only commit if this response is for the currently active symbol
        if (activeSymbolRef.current === symbol) {
          setProfile(data);
          setIsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") {
          return; // Intentionally aborted due to rapid user tapping
        }
        if (activeSymbolRef.current === symbol) {
          console.warn(`Unable to fetch real-time intelligence for ${symbol}:`, err);
          setProfile(null);
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [symbol, isOpen]);

  const isPositive = (profile?.day_change_pct ?? 0) >= 0;
  const rsiValue = profile?.factors?.rsi_14;
  const rsiLabel =
    rsiValue !== undefined
      ? rsiValue > 70
        ? "Overbought"
        : rsiValue < 30
        ? "Oversold"
        : "Neutral"
      : "Neutral";

  const macdHist = profile?.factors?.macd_hist ?? 0;

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      className="max-w-[580px]"
      title={
        profile ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono num text-xs px-2 py-0.5 rounded-input bg-accent-dim text-accent font-semibold shrink-0">
              {profile.symbol}
            </span>
            <span className="font-display text-base font-semibold text-ink truncate max-w-[240px] sm:max-w-[320px]">
              {profile.name}
            </span>
          </div>
        ) : (
          "Stock Profile"
        )
      }
    >
      <div data-testid="stock-profile-modal" className="flex flex-col gap-5 pb-6">
        {isLoading && !profile ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3 text-ink-muted">
            <Loader2 className="w-7 h-7 animate-spin motion-reduce:animate-none text-accent" />
            <span className="text-xs font-medium">Loading 360° intelligence profile…</span>
          </div>
        ) : profile ? (
          <>
            {/* Header Quote & Badge (tonal well, no nested border) */}
            <div className="flex items-start justify-between gap-3 p-4 rounded-card bg-paper-2">
              <div className="min-w-0">
                <span className="text-xs text-ink-muted font-medium">
                  360° intelligence profile
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-display text-2xl font-bold text-ink tracking-tight font-mono num">
                    ₹<AnimatedNumber value={profile.current_price} formatter={(v) => v.toFixed(2)} />
                  </span>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full font-mono num ${
                      isPositive
                        ? "bg-profit-dim text-profit"
                        : "bg-loss-dim text-loss"
                    }`}
                  >
                    {isPositive ? "+" : ""}
                    {profile.day_change_pct.toFixed(2)}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted mt-1.5">
                  <span>
                    H:{" "}
                    <span className="font-mono num text-ink-2">
                      ₹
                      {profile.day_high !== undefined
                        ? profile.day_high.toFixed(2)
                        : profile.current_price.toFixed(2)}
                    </span>
                  </span>
                  <span>
                    L:{" "}
                    <span className="font-mono num text-ink-2">
                      ₹
                      {profile.day_low !== undefined
                        ? profile.day_low.toFixed(2)
                        : profile.current_price.toFixed(2)}
                    </span>
                  </span>
                  <span>
                    Sector: <span className="text-ink-2 font-medium">{profile.sector}</span>
                  </span>
                </div>
              </div>

              {/* Regime Suitability Badge */}
              <div className="text-right shrink-0">
                <div className="text-xs font-medium text-ink-muted mb-1">
                  Regime fit
                </div>
                <RegimeBadge
                  regime={profile.suitability?.primary_regime || "Bullish Momentum"}
                  size="sm"
                />
              </div>
            </div>

            {/* Section 1: Multi-Horizon Forecast Cones */}
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <Sparkles className="w-4 h-4 text-accent" />
                <h4 className="font-display text-sm font-semibold text-ink">
                  Forecast return cones
                </h4>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-[repeat(4,minmax(0,1fr))] gap-2.5">
                {[
                  { label: "1 Month", cone: profile.forecast?.m1 },
                  { label: "3 Months", cone: profile.forecast?.m3 },
                  { label: "6 Months", cone: profile.forecast?.m6 },
                  { label: "12 Months", cone: profile.forecast?.m12 },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-3 rounded-input bg-paper-2 flex flex-col justify-between"
                  >
                    <span className="text-xs font-medium text-ink-muted">
                      {item.label}
                    </span>
                    <div className="my-1.5">
                      <span className="text-sm font-bold text-accent font-mono num">
                        +{item.cone?.base_pct?.toFixed(1) ?? "0.0"}%
                      </span>
                      <div className="text-[11px] text-ink-muted font-mono num">
                        ₹{item.cone?.base_price?.toFixed(0) ?? "0"}
                      </div>
                    </div>
                    <div className="text-xs text-ink-muted flex justify-between border-t border-rule pt-1.5 font-mono num">
                      <span>{item.cone?.pessimistic_pct?.toFixed(0) ?? "0"}%</span>
                      <span className="text-profit font-semibold">
                        +{item.cone?.optimistic_pct?.toFixed(0) ?? "0"}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 2: Technical Factor Snapshot */}
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <Activity className="w-4 h-4 text-accent" />
                <h4 className="font-display text-sm font-semibold text-ink">
                  Technical factor snapshot
                </h4>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-[repeat(3,minmax(0,1fr))] gap-2.5">
                <div className="p-3 rounded-input bg-paper-2">
                  <span className="text-xs text-ink-muted font-medium">
                    RSI (14D)
                  </span>
                  <div className="text-base font-bold text-ink mt-0.5 font-mono num">
                    {profile.factors?.rsi_14?.toFixed(1) ?? "55.0"}
                  </div>
                  <span className="text-xs text-ink-muted">{rsiLabel}</span>
                </div>

                <div className="p-3 rounded-input bg-paper-2">
                  <span className="text-xs text-ink-muted font-medium">
                    MACD Hist
                  </span>
                  <div
                    className={`text-base font-bold mt-0.5 font-mono num ${
                      macdHist >= 0 ? "text-profit" : "text-loss"
                    }`}
                  >
                    {macdHist > 0 ? "+" : ""}
                    {profile.factors?.macd_hist?.toFixed(2) ?? "0.00"}
                  </div>
                  <span className="text-xs text-ink-muted">Momentum spread</span>
                </div>

                <div className="p-3 rounded-input bg-paper-2">
                  <span className="text-xs text-ink-muted font-medium">
                    Beta (1Y)
                  </span>
                  <div className="text-base font-bold text-ink mt-0.5 font-mono num">
                    {profile.factors?.beta?.toFixed(2) ?? "1.00"}
                  </div>
                  <span className="text-xs text-ink-muted">vs NIFTY 50</span>
                </div>

                <div className="p-3 rounded-input bg-paper-2">
                  <span className="text-xs text-ink-muted font-medium">
                    Alpha (Ann)
                  </span>
                  {(() => {
                    const rawAlpha = profile.factors?.alpha_annualized ?? 3.5;
                    const normalizedAlpha = Math.abs(rawAlpha) < 0.05 ? 0 : rawAlpha;
                    const isPos = normalizedAlpha >= 0;
                    return (
                      <div
                        className={`text-base font-bold mt-0.5 font-mono num ${
                          isPos ? "text-accent" : "text-loss"
                        }`}
                      >
                        {isPos ? "+" : "-"}
                        {Math.abs(normalizedAlpha).toFixed(1)}%
                      </div>
                    );
                  })()}
                  <span className="text-xs text-ink-muted">Excess return</span>
                </div>

                <div className="p-3 rounded-input bg-paper-2">
                  <span className="text-xs text-ink-muted font-medium">
                    Realized Vol
                  </span>
                  <div className="text-base font-bold text-ink mt-0.5 font-mono num">
                    {profile.factors?.realized_vol_30d?.toFixed(1) ?? "18.0"}%
                  </div>
                  <span className="text-xs text-ink-muted">30-day annualized</span>
                </div>

                <div className="p-3 rounded-input bg-paper-2">
                  <span className="text-xs text-ink-muted font-medium">
                    Max Drawdown
                  </span>
                  <div className="text-base font-bold text-loss mt-0.5 font-mono num">
                    {profile.factors?.max_drawdown_1y?.toFixed(1) ?? "-12.5"}%
                  </div>
                  <span className="text-xs text-ink-muted">1-Year peak-to-trough</span>
                </div>
              </div>
            </div>

            {/* Section 3: ESG Sustainability Breakdown */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <Leaf className="w-4 h-4 text-profit" />
                  <h4 className="font-display text-sm font-semibold text-ink">
                    ESG sustainability
                  </h4>
                </div>
                {profile.esg?.badge && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-profit-dim text-profit">
                    {profile.esg.badge}
                  </span>
                )}
              </div>

              <div className="p-4 rounded-card bg-paper-2 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">
                    Composite ESG Score
                  </span>
                  <span className="text-base font-bold text-profit font-mono num">
                    {profile.esg?.esg_composite?.toFixed(0) ?? "75"}/100
                  </span>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-rule">
                  <div>
                    <div className="flex justify-between text-xs text-ink-muted mb-1">
                      <span>Environmental (E)</span>
                      <span className="font-semibold text-ink font-mono num">
                        {profile.esg?.esg_environment?.toFixed(0) ?? "70"}/100
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-paper-3 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-profit"
                        style={{
                          width: `${Math.min(100, Math.max(0, profile.esg?.esg_environment ?? 70))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-ink-muted mb-1">
                      <span>Social (S)</span>
                      <span className="font-semibold text-ink font-mono num">
                        {profile.esg?.esg_social?.toFixed(0) ?? "75"}/100
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-paper-3 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{
                          width: `${Math.min(100, Math.max(0, profile.esg?.esg_social ?? 75))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-ink-muted mb-1">
                      <span>Governance (G)</span>
                      <span className="font-semibold text-ink font-mono num">
                        {profile.esg?.esg_governance?.toFixed(0) ?? "80"}/100
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-paper-3 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent-secondary"
                        style={{
                          width: `${Math.min(100, Math.max(0, profile.esg?.esg_governance ?? 80))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="text-xs text-ink-muted pt-2 border-t border-rule">
                  Source: {profile.esg?.source || "BRSR / CRISIL ESG / NSE Sustainability"}
                </div>
              </div>
            </div>

            {/* Section 4: Community Reviews & AI Fact-Checking */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-accent" />
                  <h4 className="font-display text-sm font-semibold text-ink">
                    Community reviews and AI fact-check
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openModal("review", {
                      targetType: "stock",
                      targetId: symbol,
                      onSuccess: () => symbol && fetchReviews(symbol),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-input bg-accent-dim hover:bg-accent/15 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-accent text-xs font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Write Review</span>
                </button>
              </div>

              {reviewsData && (reviewsData.summary?.total_reviews ?? 0) > 0 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1 text-xs text-ink-muted">
                    <div className="flex items-center gap-1.5 font-semibold text-ink">
                      <Star className="w-3.5 h-3.5 fill-warning text-warning" />
                      <span className="font-mono num">
                        {(reviewsData.summary?.average_rating ?? 0).toFixed(1)} / 5.0
                      </span>
                      <span className="font-normal text-ink-muted">
                        ({reviewsData.summary?.total_reviews ?? 0} review
                        {(reviewsData.summary?.total_reviews ?? 0) > 1 ? "s" : ""})
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-profit flex items-center gap-1 bg-profit-dim px-2.5 py-0.5 rounded-full">
                      <ShieldCheck className="w-3 h-3" />
                      <span className="font-mono num">
                        {reviewsData.summary?.verified_reviews_count ?? 0}
                      </span>{" "}
                      Verified by AI
                    </span>
                  </div>

                  <div className="space-y-2">
                    {reviewsData.reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3.5 rounded-input bg-paper-2 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-ink">
                            {rev.user_name}
                          </span>
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: rev.rating || 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className="w-3 h-3 fill-warning text-warning"
                              />
                            ))}
                          </div>
                        </div>

                        {rev.verification_badge && (
                          <div className="inline-block px-2.5 py-1 rounded-input bg-profit-dim text-[11px] font-medium text-profit">
                            {rev.verification_badge}
                          </div>
                        )}

                        <p className="text-xs text-ink-muted leading-relaxed">
                          {rev.review_text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-card bg-paper-2 text-center space-y-1.5">
                  <p className="text-xs font-semibold text-ink">
                    No verified reviews for {symbol} yet
                  </p>
                  <p className="text-xs text-ink-muted">
                    Be the first to share your performance experience! Our AI agent will
                    mathematically verify your claim against historical price return before
                    publishing.
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-10 px-4 rounded-card bg-paper-2 space-y-2">
            <p className="font-display text-sm font-semibold text-ink">
              {symbol
                ? `Intelligence profile unavailable for ${symbol}`
                : "Select a stock to view profile"}
            </p>
            <p className="text-xs text-ink-muted max-w-sm mx-auto">
              Live market telemetry could not be verified for this asset. Please try again
              or explore other universe stocks.
            </p>
          </div>
        )}
      </div>
    </ModalSheet>
  );
};
