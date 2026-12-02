/* Landing content. Every figure and claim comes from README.md, CONTEXT.md, docs/PRD.md or the story data. */
import pkg from "../../../../package.json";

export const APP_VERSION = pkg.version;

/** Top-bar and footer anchors: label and the id of the element to scroll to. */
export const NAV_LINKS = [
  { label: "How it works", target: "chapter-0" },
  { label: "What you get", target: "product" },
  { label: "Costs", target: "costs" },
  { label: "FAQ", target: "faq" },
] as const;

export const PROBLEM = {
  kicker: "Why this exists",
  title: "Three ways to invest in India. None of them shows its work.",
  options: [
    { name: "Speculative tips", line: "Black-box calls that say what to buy and never why.", figure: null, unit: null },
    { name: "Bank wealth advisers", line: "High commissions, charged on your assets year after year.", figure: "1.5% to 2.5%", unit: "of your assets, every year" },
    { name: "Fixed deposits", line: "Safe, and low-yielding.", figure: null, unit: null },
  ],
  answer:
    "QuantNiti is built for the gap between them: every recommendation arrives with its market regime, its range of outcomes, its costs and the checks it passed, explained in plain language.",
} as const;

/** The cost figures behind the Costs slider. Percentages are of the amount; bps are basis points (1 bp = 0.01%). */
export const COSTS = {
  adviserPctMin: 1.5,
  adviserPctMax: 2.5,
  tradeBps: 15,
  amountMin: 10_000,
  amountMax: 1_000_000,
  amountStep: 10_000,
  amountDefault: 100_000,
} as const;

export type ProductAreaId = "market" | "universe" | "grow" | "holdings" | "learning" | "nitibot";

export const PRODUCT_AREAS: { id: ProductAreaId; name: string; line: string }[] = [
  { id: "market", name: "Market Overview", line: "See whether the market is in a Bull, Bear or Sideways phase, in plain words, before you decide anything." },
  { id: "universe", name: "Asset Universe", line: "Browse the eligible stocks and ETFs with a low, likely and high range for each, not a single target." },
  { id: "grow", name: "Grow Wizard", line: "Five steps from capital to a portfolio sized in whole shares you could actually buy." },
  { id: "holdings", name: "Live Holdings", line: "Follow a virtual paper portfolio, marked to market, with alerts when the market or your weights shift." },
  { id: "learning", name: "Learning Lab", line: "Bite-sized cards and video explainers on four tracks, for people with no finance background." },
  { id: "nitibot", name: "NitiBot", line: "Ask about your portfolio in plain language. Answers come from QuantNiti's own regime, portfolio and backtest data." },
];

export const GROW_STEPS = ["Capital", "Horizon", "Persona", "Allocation", "Deep dive"] as const;
export const LEARNING_TRACKS = ["Basics", "Regimes", "Risk", "Quant"] as const;
export const NITIBOT_SAMPLE_QUESTION = "What does HRP optimization mean?";

export const PERSONA_TEASER = {
  kicker: "Before you sign up",
  title: "How do you react when stocks fall?",
  lead: "This is the first of the three questions that set up your profile. Answer it here and it carries over.",
} as const;

export const FAQ: { q: string; a: string }[] = [
  {
    q: "Is this financial advice?",
    a: "No. QuantNiti is educational decision support. Advisory licensing under SEBI RIA rules is outside the project's scope, and NitiBot does not give personalised financial advice. For investment decisions, consult a SEBI-registered advisor.",
  },
  {
    q: "Can I invest real money through it?",
    a: "No. Portfolios are virtual paper portfolios, and live broker order routing is out of scope. Quantities are sized in whole shares, the way Indian retail brokers sell them.",
  },
  {
    q: "What costs does the engine count?",
    a: "Every simulated trade pays NSE delivery costs including STT and GST: 15.0 bps (0.15%) by default, and 16.4 bps (0.164%) on a ₹9L trade. Orders fill at the next day's price. Bank advisers, for comparison, charge 1.5% to 2.5% of your assets a year.",
  },
  {
    q: "Where does the data come from?",
    a: "Daily NSE end-of-day prices through yfinance for a 61-stock eligible universe, cleaned using only information that existed at the time. ESG scores use public BRSR and CRISIL reporting. If a fresh download fails, the engine falls back to its last cached data.",
  },
  {
    q: "What is the AI allowed to do?",
    a: "NitiBot answers from QuantNiti's own regime, portfolio and backtest data, as an educational assistant. It does not give stock tips, price targets or personal advice. A 3-tier shield fact-checks what it says and blocks prompt-injection attempts.",
  },
  {
    q: "Do I need an account?",
    a: "No. You can explore as a guest after the three-question quiz. An account keeps you signed in across reloads.",
  },
];

export const DISCLAIMER =
  "QuantNiti is an educational platform and simulated decision support. It does not provide personalised financial advice. For investment decisions, consult a SEBI-registered advisor.";
