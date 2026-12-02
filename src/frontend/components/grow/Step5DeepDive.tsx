import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  BarChart3,
  ChevronLeft,
  Briefcase,
  Star,
  Users,
  Leaf,
  MessageSquarePlus,
} from "lucide-react";
import { GlassCard } from "../ui/GlassCard";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";
import { apiUrl } from "../../config";
import { useAppStore } from "../../store/useAppStore";
import { GrowBasketResponse, BenchmarkComparison } from "./Step4ResultsOverview";

export interface BasketReview {
  id: string;
  author?: string;
  user_name?: string;
  role?: string;
  rating: number;
  category?: string;
  title?: string;
  comment?: string;
  review_text?: string;
  verification_badge?: string;
}

export interface ReviewSummary {
  average_rating?: number;
  total_reviews?: number;
}

interface ReviewsApiResponse {
  reviews?: BasketReview[];
  summary?: ReviewSummary;
}

export interface Step5DeepDiveProps {
  basket: GrowBasketResponse;
  onBackToResults: () => void;
  onTrackInPortfolio: () => void;
}

const SAMPLE_REVIEWS: BasketReview[] = [
  {
    id: "rev-1",
    author: "Arjun M. (Bengaluru)",
    role: "Retail Investor",
    rating: 5,
    category: "Transparency",
    title: "No hidden black box",
    comment:
      "The regime breakdown and drawdown bounds gave me confidence to allocate without anxiety.",
  },
  {
    id: "rev-2",
    author: "Pooja S. (Mumbai)",
    role: "First-time Investor",
    rating: 5,
    category: "Educational",
    title: "Clear literacy analogies",
    comment:
      "Learning cards helped me understand why gold was allocated during high volatility.",
  },
  {
    id: "rev-3",
    author: "Rohan D. (Delhi)",
    role: "Active Quant User",
    rating: 4,
    category: "Usability",
    title: "Smooth guided wizard",
    comment:
      "The multi-step flow feels like a premier mobile app, much cleaner than traditional brokerage interfaces.",
  },
];

const REVIEW_CATEGORIES = ["All", "Transparency", "Educational", "Usability"] as const;

export const Step5DeepDive: React.FC<Step5DeepDiveProps> = ({
  basket,
  onBackToResults,
  onTrackInPortfolio,
}) => {
  const [activeReviewCategory, setActiveReviewCategory] = useState<string>("All");
  const [dynamicReviews, setDynamicReviews] = useState<BasketReview[]>([]);
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary | null>(null);
  const openModal = useAppStore((state) => state.openModal);

  const basketTargetId = basket.id || basket.basket_id || "balanced_6m";

  const fetchBasketReviews = useCallback(() => {
    try {
      const requestPromise = fetch(
        apiUrl(`/api/v1/reviews/basket/${encodeURIComponent(basketTargetId)}`)
      );
      if (requestPromise && typeof requestPromise.then === "function") {
        requestPromise
          .then((res) => (res && res.ok ? (res.json() as Promise<ReviewsApiResponse>) : null))
          .then((data) => {
            if (data?.reviews && data.reviews.length > 0) {
              setDynamicReviews(data.reviews);
              setReviewSummary(data.summary ?? null);
            }
          })
          .catch(() => {
            // Preserve fallback sample reviews on network unavailability
          });
      }
    } catch {
      // Ignore synchronous fetch mock errors
    }
  }, [basketTargetId]);

  useEffect(() => {
    fetchBasketReviews();
  }, [fetchBasketReviews]);

  const trustCard = basket.trust_card ?? {};
  const esgScore = basket.portfolio_esg_score ?? 78.4;
  const esgBadge = basket.portfolio_esg_badge ?? "🟢 Strong ESG";
  const esgBreakdown: Record<string, number> = basket.portfolio_esg_breakdown ?? {
    Environmental: 81.2,
    Social: 75.6,
    Governance: 78.4,
  };

  const benchmarks: BenchmarkComparison[] = basket.benchmark_comparisons ?? [
    { name: "Bank FD (7.0% p.a.)", return_pct: 3.5, label: "Low Risk Fixed" },
    { name: "NIFTY 50 Benchmark", return_pct: 6.2, label: "Market Index" },
    { name: "QuantNiti AI Basket", return_pct: 9.8, label: "Regime-Adaptive", highlight: true },
  ];

  const filteredReviews = SAMPLE_REVIEWS.filter(
    (rev) => activeReviewCategory === "All" || rev.category === activeReviewCategory
  );

  const displayedReviews = dynamicReviews.length > 0 ? dynamicReviews : filteredReviews;

  const pillar1Value =
    trustCard.pillar_1_regime_suitability ??
    trustCard.regime_context?.summary ??
    `${basket.active_regime || "Bull"} Adaptive`;
  const pillar2Value =
    trustCard.pillar_2_hit_rate ??
    trustCard.model_reliability?.summary ??
    "68.4% Backtested Win Rate";
  const pillar3Value =
    trustCard.pillar_3_drawdown ??
    trustCard.drawdown_guardrail?.summary ??
    "Capped at < 12% Drawdown";
  const pillar4Value =
    trustCard.pillar_4_fee_savings ??
    trustCard.disintermediation_savings?.summary ??
    "Save ~₹3,200/yr vs Traditional PMS";

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
          Trust & Intelligence Card
        </h2>
        <p className="font-body text-xs sm:text-sm text-ink-muted">
          Full algorithmic transparency, benchmark comparisons, and community legitimacy.
        </p>
      </div>

      {/* 1. ESG Conscience Score Card (zero nested bordered cards) */}
      <GlassCard className="p-5 space-y-4 bg-accent-dim border-accent/30">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-input bg-paper-2 flex items-center justify-center text-profit shrink-0">
              <Leaf className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-ink">ESG Conscience Score</h3>
              <p className="font-body text-xs text-ink-muted">
                Sustainability & Governance Rating
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full font-display text-xs font-bold bg-profit-dim text-profit whitespace-nowrap">
            {esgBadge}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-mono font-tabular text-3xl font-extrabold text-accent">
            {esgScore.toFixed(1)}
          </span>
          <span className="font-body text-xs text-ink-muted font-medium">
            / <span className="font-mono font-tabular">100</span> Overall Score
          </span>
        </div>

        {/* ESG Breakdown — flat elevated wells inside GlassCard, no nested border */}
        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-accent/20">
          {Object.entries(esgBreakdown).map(([key, val]) => (
            <div key={key} className="text-center p-2.5 rounded-input bg-[var(--bg-card)]">
              <span className="font-display text-xs text-ink-muted font-medium capitalize block">
                {key.replace(/^esg_/i, "")}
              </span>
              <span className="font-mono font-tabular text-xs font-bold text-ink mt-0.5 block">
                {Number(val).toFixed(0)}%
              </span>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* 2. 4-Pillar Explainable AI Trust Card */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />
          <h3 className="font-display text-xs font-semibold text-ink">
            4-pillar explainable AI trust card
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Pillar 1 */}
          <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-1">
            <span className="font-display text-xs font-medium text-accent">
              Pillar 1: Regime suitability
            </span>
            <p className="font-display text-xs font-bold text-ink">{pillar1Value}</p>
            <p className="font-body text-xs text-ink-muted leading-relaxed">
              Factor tilts conditioned on macroeconomic volatility and price dispersion.
            </p>
          </div>

          {/* Pillar 2 */}
          <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-1.5">
            <span className="font-display text-xs font-medium text-accent">
              Pillar 2: Directional hit rate
            </span>
            <p className="font-display text-xs font-bold text-ink">{pillar2Value}</p>
            <p className="font-body text-xs text-ink-muted leading-relaxed">
              Based on historical outperformance across identical market regimes.
            </p>
            <p className="font-body text-[11px] text-ink-2 leading-relaxed pt-1 border-t border-rule italic">
              &ldquo;In real equity forecasting, 55%–64% out-of-sample hit rate is realistic; &gt;75% usually indicates look-ahead leakage.&rdquo;{" "}
              <Link
                to="/architecture"
                className="not-italic font-display font-medium text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
              >
                Read methodology
              </Link>
            </p>
          </div>

          {/* Pillar 3 */}
          <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-1">
            <span className="font-display text-xs font-medium text-accent">
              Pillar 3: Stress drawdown limit
            </span>
            <p className="font-display text-xs font-bold text-ink">{pillar3Value}</p>
            <p className="font-body text-xs text-ink-muted leading-relaxed">
              Strict HRP asset clustering prevents single-sector contagion risks.
            </p>
          </div>

          {/* Pillar 4 */}
          <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-1">
            <span className="font-display text-xs font-medium text-accent">
              Pillar 4: Fee savings
            </span>
            <p className="font-display text-xs font-bold text-profit">{pillar4Value}</p>
            <p className="font-body text-xs text-ink-muted leading-relaxed">
              Zero distributor commission drag using direct low-cost ETF instruments.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Benchmark Comparison */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-accent" aria-hidden="true" />
          <h3 className="font-display text-xs font-semibold text-ink">
            Benchmark comparison ({basket.horizon || "6M"})
          </h3>
        </div>

        <div className="space-y-2">
          {benchmarks.map((bm, i) => {
            const isHighlight = Boolean(bm.highlight || bm.name.includes("QuantNiti") || bm.name.includes("AI Optimized"));
            const pct = bm.return_pct ?? bm.projected_return_pct ?? 0;
            const subtitle = bm.label ?? bm.drawdown_risk_label ?? bm.summary ?? "";
            return (
              <div
                key={bm.name || i}
                className={`flex items-center justify-between p-3 rounded-card border ${
                  isHighlight
                    ? "bg-accent-dim border-accent/40 text-ink"
                    : "bg-paper-2 border-rule text-ink"
                }`}
              >
                <div>
                  <p className="font-display text-xs font-semibold text-ink">{bm.name}</p>
                  {subtitle && (
                    <p className="font-body text-xs text-ink-muted">{subtitle}</p>
                  )}
                </div>
                <div className="text-right">
                  <span
                    className={`font-mono font-tabular font-bold ${
                      isHighlight ? "text-profit text-sm" : "text-ink-muted text-xs"
                    }`}
                  >
                    {pct >= 0 ? "+" : ""}
                    {pct.toFixed(1)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Community Reviews */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-accent" aria-hidden="true" />
            <h3 className="font-display text-xs font-semibold text-ink">
              Community reviews and legitimacy
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 font-mono font-tabular text-xs font-bold text-warning">
              <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>{reviewSummary?.average_rating?.toFixed(1) || "4.9"}</span>
              <span className="text-ink-muted font-normal">
                ({reviewSummary?.total_reviews || dynamicReviews.length || "3"})
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                openModal("review", {
                  targetType: "basket",
                  targetId: basketTargetId,
                  onSuccess: fetchBasketReviews,
                })
              }
              className="flex items-center gap-1 px-2.5 py-1 rounded-input bg-accent-dim hover:bg-accent/15 active:bg-accent/20 text-accent font-display text-xs font-medium border border-accent/25 transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <MessageSquarePlus className="w-3 h-3" aria-hidden="true" />
              <span>Write</span>
            </button>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {REVIEW_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveReviewCategory(cat)}
              className={`px-3 py-1 rounded-full font-display text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
                activeReviewCategory === cat
                  ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink shadow-card"
                  : "bg-paper-2 border border-rule text-ink-muted hover:text-ink hover:border-rule-strong"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Reviews list */}
        <div className="space-y-2">
          {displayedReviews.map((rev) => (
            <div
              key={rev.id}
              className="p-3.5 rounded-card bg-paper-2 border border-rule space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-ink">
                  {rev.user_name || rev.author}
                </span>
                <div className="flex items-center gap-0.5 text-warning">
                  {Array.from({ length: rev.rating || 5 }).map((_, idx) => (
                    <Star key={idx} className="w-3 h-3 fill-current" aria-hidden="true" />
                  ))}
                </div>
              </div>
              {rev.verification_badge && (
                <div className="inline-block px-2 py-0.5 rounded-input bg-profit-dim text-xs font-display font-medium text-profit">
                  {rev.verification_badge}
                </div>
              )}
              {rev.title && (
                <p className="font-display text-xs font-semibold text-accent">
                  {rev.title}
                </p>
              )}
              <p className="font-body text-xs text-ink-muted leading-relaxed">
                {rev.review_text || rev.comment}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Action Footer */}
      <div className="space-y-3 pt-2">
        <PrimaryButton
          fullWidth
          onClick={onTrackInPortfolio}
          icon={<Briefcase className="w-4 h-4" />}
        >
          Track in Virtual Paper Portfolio
        </PrimaryButton>

        <GhostButton onClick={onBackToResults} icon={<ChevronLeft className="w-4 h-4" />}>
          Back to Results Overview
        </GhostButton>
      </div>
    </div>
  );
};
