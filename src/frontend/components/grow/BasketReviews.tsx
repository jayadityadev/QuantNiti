import React from "react";
import { Star, Users, MessageSquarePlus } from "lucide-react";
import { AsyncState } from "../ui/AsyncState";
import { getReviews } from "../../api/endpoints";
import { useApi } from "../../hooks/useApi";
import { useAppStore } from "../../store/useAppStore";

export const BasketReviews: React.FC<{ basketId: string }> = ({ basketId }) => {
  const openModal = useAppStore((state) => state.openModal);
  const reviews = useApi((signal) => getReviews("basket", basketId, signal), [basketId]);

  return (
  <div className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-accent" aria-hidden="true" />
        <h3 className="font-display text-xs font-semibold text-ink">
          Community reviews and legitimacy
        </h3>
      </div>
      <div className="flex items-center gap-2">
        {reviews.data && reviews.data.summary.total_reviews > 0 && (
          <div className="flex items-center gap-1 font-mono font-tabular text-xs font-bold text-warning">
            <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>{reviews.data.summary.average_rating.toFixed(1)}</span>
            <span className="text-ink-muted font-normal">({reviews.data.summary.total_reviews})</span>
          </div>
        )}
        <button
          type="button"
          onClick={() =>
            openModal("review", {
              targetType: "basket",
              targetId: basketId,
              onSuccess: reviews.refetch,
            })
          }
          className="flex items-center gap-1 px-2.5 py-1 rounded-input bg-accent-dim hover:bg-accent/15 active:bg-accent/20 text-accent font-display text-xs font-medium border border-accent/25 transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <MessageSquarePlus className="w-3 h-3" aria-hidden="true" />
          <span>Write</span>
        </button>
      </div>
    </div>

    {/* Reviews list */}
    <AsyncState
      loading={reviews.loading}
      error={reviews.error}
      onRetry={reviews.refetch}
      isEmpty={reviews.data?.reviews.length === 0}
      emptyTitle="No reviews for this basket yet"
      emptyMessage="Be the first to share your experience."
      compact
    >
      <div className="space-y-2">
        {reviews.data?.reviews.map((rev) => (
          <div
            key={rev.id}
            className="p-3.5 rounded-card bg-paper-2 border border-rule space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold text-ink">{rev.user_name}</span>
              <div className="flex items-center gap-0.5 text-warning">
                {Array.from({ length: rev.rating }).map((_, idx) => (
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
              <p className="font-display text-xs font-semibold text-accent">{rev.title}</p>
            )}
            <p className="font-body text-xs text-ink-muted leading-relaxed">{rev.review_text}</p>
          </div>
        ))}
      </div>
    </AsyncState>
  </div>
  );
};
