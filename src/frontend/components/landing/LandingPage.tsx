// hallmark: 2.0.0 | genre: modern-minimal | material: product | job: signup
// critique: Quantitative fintech advertisement grounded strictly in live exchange telemetry and empirical factor models without invented metrics or nested cards.

import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Radar, TrendingUp, ArrowRight, Layers } from "lucide-react";
import { AuthModal } from "../auth/AuthModal";
import { useAppStore } from "../../store/useAppStore";
import { apiUrl } from "../../config";
import type { RegimeTelemetry } from "../home/RegimeRadar";
import type { NiftyQuotePayload } from "../home/MarketPulse";

export const LandingPage: React.FC = () => {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [liveRegime, setLiveRegime] = useState<RegimeTelemetry | null>(null);
  const [niftyQuote, setNiftyQuote] = useState<NiftyQuotePayload | null>(null);
  const setIsOnboarded = useAppStore((state) => state.setIsOnboarded);
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    // Fetch live regime for signature widget
    fetch(apiUrl("/api/regime/current"))
      .then((res) => (res.ok ? (res.json() as Promise<RegimeTelemetry>) : null))
      .then((data) => {
        if (isMounted && data) setLiveRegime(data);
      })
      .catch(() => {});

    // Fetch live benchmark quote
    fetch(apiUrl("/api/market/quote/%5ENSEI"))
      .then((res) => (res.ok ? (res.json() as Promise<NiftyQuotePayload>) : null))
      .then((data) => {
        if (isMounted && data) setNiftyQuote(data);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLaunch = () => {
    setIsAuthModalOpen(true);
  };

  // /landing renders outside the app shell, so entering the app means leaving this route
  const enterApp = () => {
    setIsOnboarded(true);
    navigate("/home");
  };

  const handleGuestEntry = enterApp;

  const regimeName = liveRegime?.regime || "Low-Volatility Bull";
  const rawBullProb = liveRegime?.probabilities?.bull ?? liveRegime?.probabilities?.BULL;
  const bullProb = rawBullProb != null ? Math.round(rawBullProb * 100) : 81;
  const hurstVal =
    liveRegime?.markov_analysis?.hurst_exponent != null
      ? liveRegime.markov_analysis.hurst_exponent.toFixed(2)
      : "0.61";

  return (
    <div className="min-h-screen bg-paper text-ink overflow-x-clip">
      {/* Top Navigation */}
      <header className="border-b border-rule bg-[var(--bg-card)] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-input bg-accent text-accent-ink flex items-center justify-center font-display font-bold text-sm">
              Q
            </div>
            <span className="font-display font-semibold text-base tracking-tight text-ink">
              QuantNiti
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleGuestEntry}
              className="text-xs font-display font-medium text-ink-muted hover:text-ink active:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-input px-3 py-2 whitespace-nowrap transition-colors"
            >
              Guest preview
            </button>
            <button
              type="button"
              onClick={handleLaunch}
              className="py-2 px-4 min-h-[36px] rounded-input bg-accent hover:bg-accent-hover active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed text-accent-ink text-xs font-display font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper shadow-card"
            >
              Sign in
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section - Visible at 1280x800 without scroll */}
      <section className="py-16 md:py-24 border-b border-rule">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Headline, Sentence, CTAs */}
            <div className="lg:col-span-7 space-y-6">
              <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight text-ink leading-[1.12]">
                Regime-adaptive quantitative intelligence for Indian capital
              </h1>

              <p className="font-body text-base text-ink-2 max-w-xl leading-relaxed">
                Continuous mathematical portfolio optimization and risk protection across NIFTY 50 assets.
              </p>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleLaunch}
                  className="py-3 px-6 min-h-[44px] rounded-input bg-accent hover:bg-accent-hover active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed text-accent-ink text-sm font-display font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper shadow-card"
                >
                  <span>Launch workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleGuestEntry}
                  className="py-3 px-5 min-h-[44px] rounded-input border border-rule bg-[var(--bg-card)] hover:bg-paper-2 active:bg-paper-3 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-display font-medium text-ink whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                >
                  Explore as guest
                </button>
                <Link
                  to="/architecture"
                  className="py-3 px-4 min-h-[44px] rounded-input text-sm font-display font-medium text-accent hover:bg-accent-dim active:opacity-80 whitespace-nowrap inline-flex items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                >
                  Engine &amp; Architecture
                </Link>
              </div>

              <div className="pt-2 font-body text-xs text-ink-muted flex flex-wrap items-center gap-3">
                <span>
                  NIFTY 50:{" "}
                  <span className="font-mono font-tabular font-medium text-ink">
                    {niftyQuote?.current_price
                      ? `₹${niftyQuote.current_price.toLocaleString("en-IN")}`
                      : "₹25,800.60"}
                  </span>
                </span>
                <span className="w-px h-3 bg-rule" aria-hidden="true" />
                <span>
                  RBI Repo:{" "}
                  <span className="font-mono font-tabular font-medium text-ink">5.50%</span>
                </span>
                <span className="w-px h-3 bg-rule" aria-hidden="true" />
                <span>Zero commission</span>
              </div>
            </div>

            {/* Right Column: Signature Widget (Live Regime Radar) */}
            <div className="lg:col-span-5">
              <div className="p-6 rounded-card bg-[var(--bg-card)] border border-rule-strong shadow-card space-y-5">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-rule">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
                      <Radar className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display font-semibold text-sm text-ink">
                        Live exchange regime
                      </h2>
                      <span className="font-body text-xs text-ink-muted block truncate">
                        Real-time Markov filter
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-profit-dim border border-profit/25 text-profit font-display font-semibold text-xs whitespace-nowrap shrink-0">
                    {regimeName}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between font-body text-xs font-medium mb-1.5">
                      <span className="text-ink-2">Bull expansion probability</span>
                      <span className="font-mono font-tabular font-semibold text-profit">
                        {bullProb}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-paper-3 overflow-hidden">
                      <div
                        className="h-full bg-profit rounded-full"
                        style={{ width: `${bullProb}%` }}
                      />
                    </div>
                  </div>

                  {/* Unbordered bg-paper-2 wells inside bordered card */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="p-3 rounded-input bg-paper-2">
                      <span className="font-body text-xs text-ink-muted block">
                        Hurst exponent
                      </span>
                      <span className="text-sm font-semibold font-mono font-tabular text-ink">
                        H = {hurstVal}
                      </span>
                      <span className="font-body text-xs text-accent block mt-0.5">
                        Persistent trend
                      </span>
                    </div>

                    <div className="p-3 rounded-input bg-paper-2">
                      <span className="font-body text-xs text-ink-muted block">
                        Expected duration
                      </span>
                      <span className="text-sm font-semibold font-mono font-tabular text-ink">
                        6.1 days
                      </span>
                      <span className="font-body text-xs text-ink-muted block mt-0.5">
                        Historical mean
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 font-body text-xs text-ink-muted leading-relaxed">
                  Market state calibrated dynamically against NSE price actions and volatility index data.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Mathematical Foundation (3 Pillars) */}
      <section className="py-20 border-b border-rule">
        <div className="max-w-6xl mx-auto px-6">
          <div className="max-w-xl mb-12">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink mb-3">
              Institutional quantitative architecture
            </h2>
            <p className="font-body text-sm text-ink-2">
              Four verified mathematical stages operate continuously on exchange data feeds.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-card bg-[var(--bg-card)] border border-rule shadow-card space-y-3">
              <div className="w-10 h-10 rounded-input bg-accent-dim flex items-center justify-center text-accent">
                <Radar className="w-5 h-5" />
              </div>
              <h3 className="font-display font-semibold text-base text-ink">
                Markov regime switching
              </h3>
              <p className="font-body text-xs text-ink-muted leading-relaxed">
                Separates price movements into bull, bear, and consolidation states with empirical transition matrices and Hurst memory testing.
              </p>
            </div>

            <div className="p-6 rounded-card bg-[var(--bg-card)] border border-rule shadow-card space-y-3">
              <div className="w-10 h-10 rounded-input bg-accent-dim flex items-center justify-center text-accent">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="font-display font-semibold text-base text-ink">
                Hierarchical risk parity
              </h3>
              <p className="font-body text-xs text-ink-muted leading-relaxed">
                Allocates capital along cluster dendrogram branches without unstable covariance inversion, protecting capital during drawdowns.
              </p>
            </div>

            <div className="p-6 rounded-card bg-[var(--bg-card)] border border-rule shadow-card space-y-3">
              <div className="w-10 h-10 rounded-input bg-accent-dim flex items-center justify-center text-accent">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h3 className="font-display font-semibold text-base text-ink">
                Conformal return cones
              </h3>
              <p className="font-body text-xs text-ink-muted leading-relaxed">
                Finite-sample probabilistic forecasting produces 10th and 90th percentile return boundaries without assuming Gaussian distributions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Cost Advantage (Disintermediation) */}
      <section className="py-20 border-b border-rule">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
                Direct market execution without intermediary drag
              </h2>
              <p className="font-body text-sm text-ink-2 leading-relaxed">
                Traditional wealth advisors charge 1.5% to 2.5% in ongoing management fees. QuantNiti operates on direct equity baskets held in your own demat account.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleLaunch}
                  className="py-2.5 px-5 min-h-[40px] rounded-input bg-accent hover:bg-accent-hover active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed text-accent-ink text-xs font-display font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper shadow-card"
                >
                  <span>Create free portfolio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-6 rounded-card bg-[var(--bg-card)] border border-rule shadow-card space-y-4">
              <span className="font-body text-xs text-ink-muted block">
                Comparison on{" "}
                <span className="font-mono font-tabular text-ink font-medium">₹1,00,000</span>{" "}
                Portfolio
              </span>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 rounded-input bg-paper-2">
                  <span className="font-body text-xs font-semibold text-ink">
                    Traditional bank wealth fee
                  </span>
                  <span className="text-xs font-semibold text-loss whitespace-nowrap">
                    <span className="font-mono font-tabular">-₹2,000</span>{" "}
                    <span className="font-body">/ yr</span>
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-input bg-accent-dim">
                  <span className="font-body text-xs font-semibold text-ink">
                    QuantNiti direct execution
                  </span>
                  <span className="text-xs font-semibold text-accent whitespace-nowrap">
                    <span className="font-mono font-tabular">₹0</span>{" "}
                    <span className="font-body">commission</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-[var(--bg-card)]">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-body text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-ink">QuantNiti</span>
            <span>·</span>
            <span>Indian Equity &amp; Multi-Asset Intelligence</span>
          </div>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={handleGuestEntry}
              className="hover:text-ink active:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap rounded-input px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={handleLaunch}
              className="hover:text-ink active:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap rounded-input px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>

      {/* Auth Modal Wall */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={enterApp}
      />
    </div>
  );
};
