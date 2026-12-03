import React from "react";
import { Star, ShieldCheck, MessageSquarePlus } from "lucide-react";
import { AsyncState } from "../ui/AsyncState";
import { useAppStore } from "../../store/useAppStore";
import type { ReviewsListResponse } from "../../api/types";
import type { UseApiResult } from "../../hooks/useApi";

export interface StockReviewsProps {
  symbol: string;
  reviews: UseApiResult<ReviewsListResponse>;
}

export const StockReviews: React.FC<StockReviewsProps> = ({ symbol, reviews }) => {
  const openModal = useAppStore((state) => state.openModal);
  const { data: reviewsData, loading, error, refetch } = reviews;

  return (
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
              onSuccess: refetch,
            })
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-input bg-accent-dim hover:bg-accent/15 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-accent text-xs font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>Write Review</span>
        </button>
      </div>

      <AsyncState loading={loading && !reviewsData} error={error} onRetry={refetch} compact>
        {reviewsData && reviewsData.summary.total_reviews > 0 ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1 text-xs text-ink-muted">
              <div className="flex items-center gap-1.5 font-semibold text-ink">
                <Star className="w-3.5 h-3.5 fill-warning text-warning" />
                <span className="font-mono num">
                  {reviewsData.summary.average_rating.toFixed(1)} / 5.0
                </span>
                <span className="font-normal text-ink-muted">
                  ({reviewsData.summary.total_reviews} review
                  {reviewsData.summary.total_reviews > 1 ? "s" : ""})
                </span>
              </div>
              <span className="text-[11px] font-medium text-profit flex items-center gap-1 bg-profit-dim px-2.5 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3" />
                <span className="font-mono num">
                  {reviewsData.summary.verified_reviews_count}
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
                      {Array.from({ length: rev.rating }).map((_, idx) => (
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
      </AsyncState>
    </div>
  );
};
