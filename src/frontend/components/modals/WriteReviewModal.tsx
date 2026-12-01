import React, { useState, useEffect } from "react";
import { Star, ShieldCheck, Check, AlertTriangle } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { PrimaryButton } from "../ui/PrimaryButton";
import { useAbortableRequest } from "../../hooks/useAbortableRequest";
import { apiUrl } from "../../config";

export interface WriteReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType?: "stock" | "basket" | "portfolio" | "strategy" | "platform";
  targetId?: string;
  onSuccess?: () => void;
}

interface ReviewSubmitResponse {
  is_approved?: boolean;
  verification_badge?: string;
  audit_summary?: string;
  rejection_reason?: string;
  audit_details?: {
    audit_notes?: string;
  };
}

export const WriteReviewModal: React.FC<WriteReviewModalProps> = ({
  isOpen,
  onClose,
  targetType = "stock",
  targetId = "RELIANCE",
  onSuccess,
}) => {
  const { request, isLoading } = useAbortableRequest();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [authorName, setAuthorName] = useState("");
  const [title, setTitle] = useState("");
  const [claimedReturn, setClaimedReturn] = useState("+12.4%");
  const [comment, setComment] = useState("");
  const [auditBadge, setAuditBadge] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAuditBadge(null);
      setErrorMessage(null);
      setIsSuccess(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim() || !authorName.trim() || !title.trim()) return;

    setErrorMessage(null);
    setAuditBadge(null);

    const cleanNum = claimedReturn.replace(/[^0-9.-]/g, "");
    const parsedClaim = cleanNum ? parseFloat(cleanNum) : null;

    const payload = {
      target_type: targetType,
      target_id: targetId,
      user_name: authorName.trim(),
      rating,
      title: title.trim(),
      review_text: comment.trim(),
      claimed_return_pct: parsedClaim !== null && !Number.isNaN(parsedClaim) ? parsedClaim : null,
      claimed_duration: "6M",
    };

    try {
      const response = (await request("submit-review", apiUrl("/api/v1/reviews/submit"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })) as ReviewSubmitResponse | null;

      if (response) {
        if (response.is_approved) {
          setAuditBadge(
            response.verification_badge || response.audit_summary || "AI Fact-Checked & Verified"
          );
          setIsSuccess(true);
          setTimeout(() => {
            onSuccess?.();
            onClose();
          }, 1400);
        } else {
          setErrorMessage(
            response.rejection_reason ||
              response.audit_details?.audit_notes ||
              "Review rejected by AI Fact-Checking Agent."
          );
        }
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Failed to submit review for AI verification.";
      setErrorMessage(msg);
    }
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-warning-subtle flex items-center justify-center text-warning shrink-0">
            <Star className="w-4 h-4 fill-current" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-ink text-base">
              Write a Verified Review
            </h3>
            <p className="text-[11px] text-ink-muted">
              Auditing {targetType.toUpperCase()}:{" "}
              <span className="font-mono text-accent">{targetId}</span>
            </p>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {/* Rating Stars */}
        <div className="space-y-1.5 text-center p-3 rounded-card bg-paper-2">
          <span className="text-xs text-ink-muted font-medium block">Overall Rating</span>
          <div className="flex items-center justify-center gap-1.5 pt-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Rate ${star} star`}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                className="p-1 text-ink-muted motion-safe:hover:scale-110 active:scale-95 motion-safe:transition-transform motion-reduce:transition-none rounded-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Star
                  className={`w-6 h-6 ${
                    (hoverRating || rating) >= star
                      ? "fill-warning text-warning"
                      : "text-rule-strong"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Author Name */}
        <div className="space-y-1">
          <label htmlFor="review-author-input" className="text-xs font-semibold text-ink">
            Your Name / Handle
          </label>
          <input
            id="review-author-input"
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="e.g. Arun M., Investor"
            required
            disabled={isLoading || isSuccess}
            className="w-full px-3.5 py-2.5 rounded-input bg-paper-2 border border-rule text-ink placeholder:text-ink-muted text-xs focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          />
        </div>

        {/* Review Title & Claimed Return */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="review-title-input" className="text-xs font-semibold text-ink">
              Headline
            </label>
            <input
              id="review-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Great long-term compounder"
              required
              disabled={isLoading || isSuccess}
              className="w-full px-3.5 py-2.5 rounded-input bg-paper-2 border border-rule text-ink placeholder:text-ink-muted text-xs focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="review-return-input" className="text-xs font-semibold text-ink">
              Claimed 6M Return %
            </label>
            <input
              id="review-return-input"
              type="text"
              value={claimedReturn}
              onChange={(e) => setClaimedReturn(e.target.value)}
              placeholder="e.g. +12.4%"
              disabled={isLoading || isSuccess}
              className="w-full px-3.5 py-2.5 rounded-input bg-paper-2 border border-rule text-ink placeholder:text-ink-muted text-xs font-mono num focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            />
          </div>
        </div>

        {/* Comment Text Area */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label htmlFor="review-comment-input" className="text-xs font-semibold text-ink">
              Your Experience
            </label>
            <span className="text-[10px] text-ink-muted font-mono num">
              {comment.length} / 500
            </span>
          </div>
          <textarea
            id="review-comment-input"
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, 500))}
            placeholder="Describe investment discipline, regime suitability, or price behavior..."
            required
            disabled={isLoading || isSuccess}
            className="w-full px-3.5 py-2.5 rounded-input bg-paper-2 border border-rule text-ink placeholder:text-ink-muted text-xs focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors resize-none"
          />
        </div>

        {/* AI Fact-Checking Badge preview */}
        <div className="p-3 rounded-card bg-accent-dim flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-[11px] text-ink-2 leading-relaxed">
            <span className="font-display font-semibold text-accent block">
              3-Tier AI Fact-Checking Active
            </span>
            Reviews are audited against historical price data (±3% tolerance) to prevent fraudulent claims and ensure SEBI advertisement compliance.
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="p-3 rounded-card bg-loss-dim text-loss text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-display font-semibold block">AI Verification Rejection</span>
              <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

        {auditBadge && isSuccess && (
          <div className="p-3 rounded-card bg-profit-dim text-profit text-xs flex items-start gap-2.5">
            <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-display font-semibold block">AI Audit Passed &amp; Published!</span>
              <p className="mt-0.5 text-[11px] text-ink">{auditBadge}</p>
            </div>
          </div>
        )}

        {/* Submit */}
        <div className="pt-2">
          <PrimaryButton
            type="submit"
            fullWidth
            disabled={isLoading || isSuccess || !comment.trim()}
          >
            {isLoading
              ? "Auditing with AI…"
              : isSuccess
              ? "Review Verified & Published!"
              : "Submit for AI Verification"}
          </PrimaryButton>
        </div>
      </form>
    </ModalSheet>
  );
};
