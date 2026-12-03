/**
 * The one place that words the model's signals for the screen.
 *
 * QuantNiti is educational, not advisory (CONTEXT.md: Smart Alert and Recommendation Score "Avoid: Buy signal, Sell
 * signal, Hot tip, Buy list"; docs/adr/0016 and 0001: SEBI educational guidelines, "objective signals rather than
 * speculative tips"). So the app describes how strong a model signal is, or how a strategy scored; it never tells
 * anyone to buy, sell or hold. Wording that could read as an instruction ("Strong Buy", "Hold", "Recommended
 * trading stance") does not belong in any screen, test or landing copy.
 */

export type RegimeFitBand = "high" | "moderate" | "low";

/**
 * How well a stock's factors fit the current market regime. The cut-offs are the backend's own (suitability.py gives
 * its descriptive badge at 75 and 50), so a card's wording agrees with the description the server sends.
 */
export const REGIME_FIT_BANDS: ReadonlyArray<{ band: RegimeFitBand; min: number; label: string }> = [
  { band: "high", min: 75, label: "High regime fit" },
  { band: "moderate", min: 50, label: "Moderate regime fit" },
  { band: "low", min: -Infinity, label: "Low regime fit" },
];

export function regimeFit(score: number): { band: RegimeFitBand; label: string } {
  const found = REGIME_FIT_BANDS.find((entry) => Number.isFinite(score) && score >= entry.min) ?? REGIME_FIT_BANDS[2];
  return { band: found.band, label: found.label };
}

/** The strategy that scored best in the side-by-side backtest, shown without saying anyone should follow it. */
export const STRATEGY_COMPARISON_HEADING = "Best-scoring strategy in this comparison";
export const STRATEGY_LAB_SUBTITLE = "Multi-strategy backtesting & side-by-side comparison";
