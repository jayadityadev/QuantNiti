/* Story content: one source of truth for the chapters, regimes, receipt and tech list. */
import type { Regime } from "./StoryIllustrations";

export interface Chapter {
  step: number;
  id: string;
  title: string;
  shortLabel: string;
  does: string;
  protects: string;
  money: string;
  hood: string[];
}

export const CHAPTERS: Chapter[] = [
  {
    step: 0,
    id: "chapter-0",
    title: "Data & Safety Foundation",
    shortLabel: "Data",
    does:
      "Pulls daily NSE prices for a 61-stock eligible universe (66 cached files) and cleans them using only information that existed at the time. Illiquid stocks are screened out before anything else runs.",
    protects:
      "Results can not quietly peek at the future, and every stock you see is one you could actually buy and sell without a wide spread.",
    money: "No look-ahead gains that vanish when you invest real money.",
    hood: [
      "Source: yfinance NSE end-of-day data, 66 cached parquet files",
      "Cleaning: .ffill() only, zero .bfill() look-ahead",
      "Fallback: stale-cache-first (_load_real_stale_cache)",
      "Screen: ADTV >= 10 Cr, spread <= 0.15%",
    ],
  },
  {
    step: 1,
    id: "chapter-1",
    title: "Market Weather",
    shortLabel: "Weather",
    does:
      "Before any stock is scored, the engine labels the market as Bull, Bear or Sideways. The label only uses data up to today, and it estimates how long each phase usually lasts.",
    protects:
      "Stocks are judged against the current market mood, so a falling market does not get mistaken for a bad stock, or the reverse.",
    money: "A Bear phase typically lasts about 33 days, so you know how long a rough patch has tended to last.",
    hood: [
      "3-state Gaussian Mixture Model with causal EMA smoothing",
      "Laplace-smoothed Markov transitions for regime persistence",
    ],
  },
  {
    step: 2,
    id: "chapter-2",
    title: "Return Ranges",
    shortLabel: "Ranges",
    does:
      "Sixteen price and market signals feed a drift model. Instead of one target price, you get a low, likely and high path that is calibrated against real past outcomes.",
    protects:
      "A range shows how unsure the engine really is. Out of sample, the real price landed inside the range 79% to 81% of the time across 1M, 3M and 6M.",
    money: "You see the plausible spread of outcomes before you commit money.",
    hood: [
      "16 technical and CAPM signals, Ito-adjusted drift model",
      "Split-Conformal calibration producing Q10, Q50 and Q90 price cones",
    ],
  },
  {
    step: 3,
    id: "chapter-3",
    title: "Smart Diversification",
    shortLabel: "Mix",
    does:
      "Groups stocks that move together, then spreads your money across the groups. No single stock can take more than 22% of the portfolio, and the result is turned into whole shares you can buy.",
    protects:
      "If one holding falls hard, the rest of the portfolio is built to absorb it. Idle cash earns a liquid-fund return instead of sitting still.",
    money: "Only 0.61% cash drag on a ₹1L portfolio.",
    hood: [
      "LedoitWolf covariance shrinkage",
      "Hierarchical Risk Parity clustering",
      "Integer MILP solver for whole shares; idle cash swept into LIQUIDBEES",
    ],
  },
  {
    step: 4,
    id: "chapter-4",
    title: "Costs & Guardrails",
    shortLabel: "Costs",
    does:
      "Every trade pays the real NSE delivery costs, and orders fill at the next day's price rather than the one you could not have known. A 3-tier AI shield fact-checks what the assistant tells you.",
    protects:
      "Returns you see are after costs, not before. The shield also blocks prompt-injection attempts so the assistant stays on your side.",
    money: "16.4 bps (0.164%) on a ₹9L trade, 15.0 bps (0.15%) by default, including STT and GST.",
    hood: [
      "NSE delivery friction incl. STT + GST",
      "T+1 backtester: next-bar execution only",
      "3-tier AI shield on gemini-2.5-flash",
    ],
  },
];

export const REGIMES: { key: Regime; label: string; blurb: string }[] = [
  { key: "bull", label: "Bull", blurb: "typical Bull phase" },
  { key: "sideways", label: "Sideways", blurb: "typical Sideways phase" },
  { key: "bear", label: "Bear", blurb: "typical Bear phase" },
];

export const RECEIPT_LINES = [
  { step: 0, name: "Data & Safety Foundation", figure: "61 stocks", detail: "₹10 Cr minimum daily traded value, 0.15% maximum spread" },
  { step: 1, name: "Market Weather", figure: "3 regimes", detail: "Bull 52.9d, Bear 32.8d, Sideways 73.2d" },
  { step: 2, name: "Return Ranges", figure: "79% to 81%", detail: "16 signals, checked at 1M, 3M and 6M" },
  { step: 3, name: "Smart Diversification", figure: "22% cap", detail: "Diversification ratio 1.764, 0.61% cash drag at ₹1L" },
  { step: 4, name: "Costs & Guardrails", figure: "16.4 bps", detail: "15.0 bps default, 3-tier AI shield" },
];

export const TECH_STACK = [
  "FastAPI",
  "React + TypeScript",
  "scikit-learn",
  "scipy",
  "pandas / pyarrow",
  "Gemini 2.5 Flash",
  "SQLite / PostgreSQL",
];

/** The opening sentence of both the landing hero and the in-app story. */
export const STORY_LEDE =
  "Every recommendation passes through a safe data foundation and four checks before it reaches your money.";
