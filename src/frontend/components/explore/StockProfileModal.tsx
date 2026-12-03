import React from "react";
import { ModalSheet } from "../ui/ModalSheet";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { RegimeBadge } from "../ui/RegimeBadge";
import { AsyncState } from "../ui/AsyncState";
import { getReviews, getStockProfile } from "../../api/endpoints";
import { useApi } from "../../hooks/useApi";
import { formatPercent } from "../../utils/formatters";
import { ForecastCones } from "./ForecastCones";
import { FactorSnapshot } from "./FactorSnapshot";
import { EsgBreakdown } from "./EsgBreakdown";
import { StockReviews } from "./StockReviews";

export interface StockProfileModalProps {
  symbol: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export const StockProfileModal: React.FC<StockProfileModalProps> = ({
  symbol,
  isOpen,
  onClose,
}) => {
  const active = isOpen && symbol !== null;

  const {
    data: profile,
    loading: isLoading,
    error: profileError,
    refetch: refetchProfile,
  } = useApi((signal) => getStockProfile(symbol as string, signal), [symbol], { enabled: active });
  const reviews = useApi((signal) => getReviews("stock", symbol as string, signal), [symbol], { enabled: active });

  const isPositive = (profile?.day_change_pct ?? 0) >= 0;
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
        <AsyncState loading={isLoading && !profile} error={profileError} onRetry={refetchProfile}>
          {profile && (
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
                    {formatPercent(profile.day_change_pct, 2)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted mt-1.5">
                  <span>
                    H:{" "}
                    <span className="font-mono num text-ink-2">
                      ₹
                      {profile.day_high.toFixed(2)}
                    </span>
                  </span>
                  <span>
                    L:{" "}
                    <span className="font-mono num text-ink-2">
                      ₹
                      {profile.day_low.toFixed(2)}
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
                <RegimeBadge regime={profile.suitability.primary_regime} size="sm" />
              </div>
            </div>

            <ForecastCones forecast={profile.forecast} />

            <FactorSnapshot factors={profile.factors} />

            <EsgBreakdown esg={profile.esg} />

            <StockReviews symbol={symbol as string} reviews={reviews} />
          </>
          )}
        </AsyncState>
      </div>
    </ModalSheet>
  );
};
