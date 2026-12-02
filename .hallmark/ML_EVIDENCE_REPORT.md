# QuantNiti ML & Quantitative Engine — Empirical Audit, Stress-Test & Upgrade Report

**Date:** 2026-12-01  
**Environment:** Pure WSL2 (`.venv/bin/python`, `.venv/bin/pytest`, `uv run`)  
**Dataset:** 66 cached NSE `.parquet` files in `data/cache/` (`2021-12-01` to `2026-12-01`), plus `yfinance` `^NSEI` / `^INDIAVIX` (`2019-06-01` to `2020-06-30`) for 2020 COVID crash replay.  
**Harness:** [stress_harness.py](file:///home/jayaditya/codebase/QuantNiti/.scratch/ml-audit/stress_harness.py) | **Before JSON:** [pre_fix_results.json](file:///home/jayaditya/codebase/QuantNiti/.scratch/ml-audit/pre_fix_results.json) | **After JSON:** [post_fix_results.json](file:///home/jayaditya/codebase/QuantNiti/.scratch/ml-audit/post_fix_results.json)

---

## 1. Executive Summary

- **Baseline Test Suite:** `.venv/bin/pytest tests/unit tests/integration -q --tb=short` passed **344 / 344** in `87.38s`, but code + test auditing showed many unit tests were synthetic happy-path smoke checks that missed look-ahead `.bfill()` leakage, `T+0` execution in `BUY_AND_HOLD`, HRP cap violations, NaN crashes, and compliance bypasses.
- **Phase 1 Quant Analyst Gatekeeper Verdict:** **`REJECTED_BY_QUANT_GATE` (0 / 5 subsystems passed)**.
- **Phase 3 Remediations Implemented:** Fixed 11 high-leverage defects across `cleaner.py`, `liquidity.py`, `regime/features.py`, `regime/classifier.py`, `forecasting/forecaster.py`, `forecasting/suitability.py`, `portfolio/hrp.py`, `backtest/engine.py`, `backtest/metrics.py`, `core/friction.py`, `reviews/tier3_llm.py`, `assistant/context_builder.py`, and `alerts/evaluator.py`, and locked them in [test_quant_gate_invariants.py](file:///home/jayaditya/codebase/QuantNiti/tests/unit/test_quant_gate_invariants.py).
- **Post-Fix Test Suite:** `.venv/bin/pytest tests/unit tests/integration -q --tb=short` passed **350 / 350** in `100.11s`.
- **Phase 3 Quant Analyst Gatekeeper Sign-Off:** **`CONDITIONAL_PASS`** (all targeted Phase 3 invariants resolved; remaining SOTA & data-hygiene items documented in Section 5).
- **Cross-Vendor Audit (`opencode run -m opencode/deepseek-v4.1-flash-free`):** Responded `PASS` on a 19s smoke check, but timed out at `60s` (`exit 124`) on both full-diff audit invocations.

---

## 2. Phase 0 — Honest ML Module Inventory

| Subsystem | Module / Class | Honest Classification | Key Mechanism |
|---|---|---|---|
| **Regime** | `regime/features.py` | **Statistical / Econometric** | Rolling log returns, Sample/Parkinson/Garman-Klass vol, R/S Hurst exponent |
| **Regime** | `regime/classifier.py` (`MarketRegimeClassifier`) | **Unsupervised ML + Causal Filter** | `StandardScaler` + 3-component `GaussianMixture`; Phase 3 removed 65.57% heuristic `if/elif` overrides in favor of GMM posteriors + causal EMA (`0.25`) |
| **Regime** | `regime/markov.py` (`MarkovRegimeModel`) | **Statistical / Econometric** | Laplace-smoothed 3-state discrete Markov chain & stationary solver |
| **Regime** | `regime/service.py` | **Orchestration + Heuristic Templating** | Wires `MarketDataService`, classifier, and Markov model; `if/elif` commentary |
| **Forecasting** | `forecasting/factors.py` | **Statistical / Econometric** | Technicals (EMA, Wilder RSI, MACD, Bollinger) + OLS CAPM Beta/Alpha |
| **Forecasting** | `forecasting/forecaster.py` (`MultiHorizonForecaster`) | **Statistical / Econometric + Empirical Conformal** | Hand-weighted drift (`0.50*CAPM + 0.30*mom + 0.20*EMA`) + Itô-adjusted log-normal projection + empirical multi-horizon quantile multipliers |
| **Forecasting** | `forecasting/suitability.py` | **Heuristic / Rule-Based** | Linear min-max factor weights `[10.0, 98.0]` per regime |
| **Portfolio** | `portfolio/hrp.py` (`HRPOptimizer`) | **Statistical / Mathematical Optimization** | `LedoitWolf` + constant-correlation shrinkage + spectral floor + `single`-linkage HRP + water-filling persona caps |
| **Portfolio** | `portfolio/allocation.py` (`DiscreteAllocationEngine`) | **MILP Optimization + Heuristic** | `scipy.optimize.milp` L1 tracking-error minimizer + greedy fallback |
| **Portfolio** | `portfolio/compounding_engine.py` | **Deterministic Math + Analytical GBM** | Closed-form SIP/Lump-Sum/Step-Up + analytical GBM Q10/Q50/Q90 cones |
| **Portfolio** | `portfolio/growth_calculator.py` | **Heuristic / Rule-Based** | Weighted cone aggregation + hardcoded Trust Card hit rates (`84.6%`/`81.2%`) |
| **Backtest** | `backtest/engine.py`, `metrics.py`, `service.py` | **Heuristic Rules + Statistical Metrics** | 5 TA strategies (`T+1` shifted), Sharpe/Sortino/Alpha/Beta (`rf=7.0%`) |
| **Friction** | `core/friction.py` | **Deterministic Fee Schedule** | NSE delivery STT (`0.1%` both sides), exchange (`0.00325%`), SEBI (`0.0001%`), stamp duty (`0.015%` buy), GST (`18%`), tier slippage |
| **Reviews** | `reviews/tier1_filters.py`, `tier2_factchecker.py`, `tier3_llm.py` | **Heuristic / Rule-Based + Optional LLM** | Regex/profanity/SEBI tipping filters, regex return claim verification, caps/promotional spam + optional Gemini 2.5 Flash |
| **Assistant** | `assistant/context_builder.py`, `memory.py`, `service.py` | **Heuristic RAG + LLM (`gemini-2.5-flash`)** | Template-formatted ML context + keyword literacy matching + Gemini chat |
| **Alerts** | `alerts/evaluator.py`, `service.py` | **Heuristic / Rule-Based** | Fixed-threshold evaluators (regime shift, drift >5%, RSI, drawdown, 52w high, z-score >=2.0) |
| **Data** | `data/cleaner.py`, `liquidity.py`, `provider.py`, `cache.py`, `service.py` | **Data Engineering + Stochastic Sim** | OHLCV sanitization, `ffill` alignment, ADTV/spread/mcap screening, `yfinance` + `MockDataProvider` (GBM + OU VIX) |

---

## 3. Before vs. After Empirical Stress-Test Evidence

All metrics measured via `.venv/bin/python .scratch/ml-audit/stress_harness.py` on real cached NSE data (`20` liquid NSE stocks, `820` strictly causal walk-forward out-of-sample observations per horizon).

### A. Regime, Data Hygiene & Guardrail Invariants

| Check / Metric | Before (Phase 0) | After (Phase 3) | Quant Gate Status |
|---|---|---|---|
| VIX `.bfill()` look-ahead leak (`regime/features.py`) | `true` (leaked) | **`false`** | **PASS** |
| Pre-IPO `.bfill()` leak (`data/cleaner.py` on `JIOFIN`) | `true` (leaked) | **`false`** | **PASS** |
| Markov expected durations (Bull / Bear / Sideways) | `6.7d / 5.0d / 11.3d` | **`52.9d / 33.2d / 73.0d`** | **CONDITIONAL_PASS** |
| Causal OOS vs full-sample regime agreement | `0.8349` | `0.6206` | **CONDITIONAL_PASS** |
| 2020 COVID crash (`yfinance ^NSEI/^INDIAVIX`) | `85.3%` Bear / `14.7%` Sideways | `70.6%` Bear / `29.4%` Sideways | **PASS** |
| 2022 rate-hike chop (`2022-01..2022-06`) | `71.9%` Bear / `16.7%` Sideways / `11.5%` Bull | `100.0%` Bear | **CONDITIONAL_PASS** |
| 2023–24 momentum rally (`2023-04..2024-09`) | `57.5%` Sideways / `40.9%` Bull / `1.6%` Bear | `46.3%` Bull / `48.0%` Sideways / `5.7%` Bear | **CONDITIONAL_PASS** |
| Suitability NaN propagation / Pydantic crash | `true` / `true` (crashed) | **`false` / `false`** | **PASS** |
| HRP `apply_weight_caps` max seen (cap=`0.22`) | `0.2252` (**violated**) | **`0.2200` (exact)** | **PASS** |
| HRP single-NaN `LedoitWolf` shrinkage bypass | `true` (`0.0`) | **`false` (>0)** | **PASS** |
| `BUY_AND_HOLD` Day-0 position (`T+0` leak) | `1.0` (**leaked**) | **`0.0` (`T+1` causal)** | **PASS** |
| `friction.py` `slippage_bps: None` crash | `true` (crashed) | **`false`** | **PASS** |
| `liquidity.py` unknown ticker (`FAKEUNKNOWN`) | `is_eligible=true` (₹50 Cr) | **`is_eligible=false` (₹0)** | **PASS** |
| `tier3_llm` blocks `"GUARANTEED 100X MULTIBAGGER JOIN NOW"` | `false` (passed) | **`true` (blocked)** | **PASS** |
| `RAGContextBuilder` strips prompt-injection overrides | `false` (unescaped) | **`true` (redacted)** | **PASS** |
| `evaluate_drawdown_breach(..., max_dd_override=0.0)` | `None` (ignored `0.0`) | **Triggered alert** | **PASS** |

### B. Forecasting Walk-Forward Out-of-Sample Calibration (820 Obs / Horizon)

| Horizon | Before IC / RankIC | After IC / RankIC | Before Hit Rate | After Hit Rate | Before 80% Cov | After 80% Cov | Tail Split (After: `<Q10` / `>Q90`) |
|---|---|---|---|---|---|---|---|
| **1M (21d)** | `0.0437 / 0.0283` | `0.0284 / 0.0219` | `55.61%` | `54.88%` | `72.93%` | **`79.76%`** | `10.24% / 10.00%` (**PASS**) |
| **3M (63d)** | `0.0840 / 0.0537` | `0.0770 / 0.0546` | `59.88%` | `58.41%` | `70.37%` | **`74.63%`** | `11.10% / 14.27%` (improved) |
| **6M (126d)** | `0.1254 / 0.0980` | `0.1248 / 0.1028` | `64.51%` | `63.41%` | `68.17%` | `66.83%` | `16.22% / 16.95%` (open) |

### C. Backtest & Indian Statutory Friction Stress (`RELIANCE`, `1x/2x/5x`)

| Strategy | 1x CAGR (After) | 1x Sharpe (`rf=7%`) | 1x MaxDD | 1x Total Cost (Before -> After) | 5x CAGR (After) | 5x Total Cost (Before -> After) |
|---|---|---|---|---|---|---|
| **Buy & Hold** | `4.19%` | `-0.01` | `-27.18%` | `₹200 -> ₹200` | `4.02%` | `₹1,000 -> ₹1,000` |
| **MA Crossover** | `-0.74%` | `-0.45` | `-25.35%` | `₹6,600 -> ₹6,272` | `-5.97%` | `₹33,000 -> ₹27,538` |
| **RSI Mean Rev.** | `4.55%` | `-0.08` | `-20.79%` | `₹2,400 -> ₹2,921` | `2.51%` | `₹12,000 -> ₹13,955` |
| **Bollinger Bands** | `-4.43%` | `-0.96` | `-25.05%` | `₹9,000 -> ₹7,539` | `-11.23%` | `₹45,000 -> ₹31,924` |
| **Dual Momentum** | `-9.69%` | `-1.25` | `-42.14%` | `₹24,600 -> ₹19,567` | `-26.19%` | `₹1,23,000 -> ₹64,032` |

*Note:* ₹9L statutory delivery basket friction via `calculate_indian_statutory_friction`: **₹1,475.58 (16.4 bps)**.

---

## 4. Phase 2 — Ranked Frontier ML SOTA Upgrade Roadmap

| Priority | Subsystem | Current Baseline | Recommended SOTA Upgrade | Expected Lift & Latency Fit |
|---|---|---|---|---|
| **P0** | **Data Hygiene (`data/service.py`, `data/cache/`)** | 7 synthetic `MockDataProvider` parquets in `data/cache/` (`DLF`, `JIOFIN`, `LIQUIDBEES`, `PERSISTENT`, `POLYCAB`, `TATAMOTORS`, `ZOMATO`); residual `.bfill()` at `service.py:187` | Purge synthetic parquets, block `MockDataProvider` from writing to `settings.cache_dir` under `PYTEST_CURRENT_TEST`, remove `service.py:187` `.bfill()` | Eliminates silent data poisoning & pre-IPO leakage (`0ms` overhead) |
| **P0** | **Backtest Shootout (`backtest/service.py:251-280`)** | `"HRP"` and `"60/40"` labels execute single-stock `MA_CROSSOVER` / `BOLLINGER_BANDS` | Wire genuine multi-asset HRP & 60/40 portfolio backtests or correct labels | Eliminates misleading strategy comparisons |
| **P1** | **Cross-Sectional Alpha & Conformal Intervals (`forecasting/`)** | Unfitted linear factor blend (`RankIC 0.02–0.10`), 3M/6M under-coverage (`74.6%`/`66.8%`), hardcoded `84.6%` Trust Card hit rate | Train **LightGBM Cross-Sectional Ranker** (LambdaMART / RankIC objective) under **Purged & Embargoed K-Fold / CPCV** + **Deflated Sharpe Ratio (DSR)**; calibrate **Split-Conformal** intervals on out-of-sample residuals `\|y - ŷ\|` per horizon | Higher RankIC, true `>=80%` coverage at 3M/6M/12M, honest Trust Card metrics (`<20ms` inference) |
| **P1** | **Regime Detection (`regime/`)** | `GaussianMixture` + causal EMA (`0.25`); `get_current_regime()` passes 1-row frame (no EMA warmup) | **Gaussian / Student-t HMM** with online forward-filtering (passing trailing window into `get_current_regime()`) | Eliminates 1-row warmup gap & improves OOS stability (`<10ms`) |
| **P2** | **Portfolio Construction (`portfolio/hrp.py`, `service.py`)** | `LedoitWolf` + `single`-linkage HRP; post-HRP `v >= 0.03` pruning can nudges weights above cap | **Marchenko-Pastur (RMT) denoising** before **Nested Clustered Optimization (NCO)** + CVaR-constrained post-pruning projection | Better tail-risk control under crisis correlation shocks (`<15ms`) |

---

## 5. Verification Commands & Reproducibility

```bash
# 1. Full backend/ML test suite (post-fix)
.venv/bin/pytest tests/unit tests/integration -q --tb=short
# -> 350 passed in 100.11s (0:01:40)

# 2. Quant-Gate invariant regression suite
.venv/bin/pytest tests/unit/test_quant_gate_invariants.py -v
# -> 6 passed

# 3. Reproducible empirical stress & OOS benchmark harness
.venv/bin/python .scratch/ml-audit/stress_harness.py
# -> 16.19s (post_fix_results.json)
```


---

## 6. P0/P1 Follow-Up Upgrades & LightGBM Purged-CV Benchmark (2026-12-02)

### A. P0/P1 Fixes Completed
1. **Data Hygiene & Real NSE Cache (`src/app/data/service.py`, `data/cache/`):**
   - Removed residual `aligned_matrix.bfill(inplace=True)` in `get_aligned_dataset()` (`ffill()` only).
   - Added `_should_save_to_cache()` to block `MockDataProvider` and `PYTEST_CURRENT_TEST` from writing synthetic parquets into `settings.cache_dir`.
   - Audited all 66 `.parquet` files in `data/cache/`: replaced **64 / 66** with real Yahoo Finance history (including `DLF`, `JIOFIN` 810 rows, `LIQUIDBEES` 1234 rows @ `1000.0`, `PERSISTENT`, `POLYCAB`) and quarantined 2 delisted/unresolvable synthetic-only symbols (`TATAMOTORS.parquet`, `ZOMATO.parquet`) to `.scratch/ml-audit/quarantined_synthetic_cache/`.
2. **Backtest Shootout & Regime EMA Warmup (`src/app/ml/backtest/service.py`, `src/app/ml/regime/service.py`):**
   - Fixed `run_strategy_shootout` labels (`"Run B: Dual Momentum (20d)"`, `"Run C: MA Crossover (20/50)"`, `"Run D: Bollinger Band Breakout"`) to match actual executed strategies.
   - Updated `RegimeService.get_current_regime()` to pass the trailing 60-row feature window (`features_df.iloc[-60:]`) into `predict_proba()` so the causal EMA filter (`0.25`) is warmed up consistently with `get_regime_history()`.
3. **Conformal Calibration, Trust Card & Post-Pruning Caps (`forecaster.py`, `growth_calculator.py`, `portfolio/service.py`):**
   - Updated `_compute_conformal_multipliers()` to center `h_returns` by `ito_drift_tau` (model residual) with clip bounds `[-4.0, -0.8]` / `[0.8, 4.0]`. On the 20-stock `stress_harness.py` (`n=820`, real NSE cache): **1M** 80% coverage = `79.39%`, **3M** = `75.24%`, **6M** = `66.59%` (on the 25-stock `n=1050` run: `79.90% / 79.14% / 79.14%`).
   - Replaced hardcoded `84.6%` / `81.2%` Trust Card hit rates in `build_trust_card_pillars()` with `WALK_FORWARD_OOS_HIT_RATES` (`56.2%`–`63.8%`, explicitly labeled `"Walk-forward OOS"`).
   - Fixed `GrowService.recommend_basket()` to pass `clean_h` consistently and re-apply `apply_weight_caps()` + recompute `port_cvar`/`port_dr` after `v >= 0.03` pruning.

### B. LightGBM Cross-Sectional Ranker vs. Linear Factor Blend (Purged & Embargoed Walk-Forward CV)
Measured via [lgbm_ranker_benchmark.py](file:///home/jayaditya/codebase/QuantNiti/.scratch/ml-audit/lgbm_ranker_benchmark.py) ([lgbm_benchmark.json](file:///home/jayaditya/codebase/QuantNiti/.scratch/ml-audit/lgbm_benchmark.json)) across 20 real NSE stocks (`1233` dates, `embargo = horizon_days`):

| Horizon | Model | Pearson IC | Spearman RankIC | Q5–Q1 Spread | DSR | E2E Latency (ms/pred) |
|---|---|---|---|---|---|---|
| **1M (21d)** | `linear_factor_blend` | `-0.0064` | `-0.0093` | `+0.33%` | `0.5185` | `8.73 ms` |
| **1M (21d)** | **`lgbm_ranker_lambdarank`** | **`+0.0111`** | **`+0.0167`** | **`+0.91%`** | **`0.7647`** | **`6.77 ms`** (`0.53 ms` model) |
| **3M (63d)** | `linear_factor_blend` | `-0.0212` | `-0.0240` | `+0.30%` | `0.3365` | `8.73 ms` |
| **3M (63d)** | **`lgbm_regressor_zscore`** | **`+0.0515`** | **`+0.0588`** | **`+3.04%`** | **`0.8556`** | **`6.73 ms`** (`0.50 ms` model) |
| **6M (126d)** | `linear_factor_blend` | `-0.0545` | `-0.0259` | `-1.62%` | `0.0537` | `8.73 ms` |
| **6M (126d)** | **`lgbm_ranker_lambdarank`** | **`+0.0249`** | **`+0.0035`** | **`+2.22%`** | **`0.4061`** | **`6.82 ms`** (`0.58 ms` model) |

*Note:* All IC t-stats remain `< |1.96|` on this 20-stock / 23–33-date OOS sample; expanding to the full NIFTY 100/200 cross-section is recommended before promoting LightGBM to production.

### C. Final Verification
- `.venv/bin/pytest tests/unit tests/integration -q --tb=short` → **350 passed in 124.39s (0:02:04)**.
- `.venv/bin/python .scratch/ml-audit/stress_harness.py` → **exit 0** (`39.89s`, `final_v2_results.json`, all leakage/cap/NaN/guardrail flags clean).


---

## 7. Final Production Hardening & Quant Gatekeeper `PASS` Sign-Off (2026-12-02)

### A. Final Hardening Implemented
1. **Stale-Cache-First Data Fallback ([src/app/data/service.py](file:///home/jayaditya/codebase/QuantNiti/src/app/data/service.py)):**
   - `get_history()` and `get_latest_quote()` resolve valid cache → live provider → `_load_real_stale_cache()` (`is_synthetic=False`, `provenance="stale_cache"`) before checking `_is_synthetic_allowed(allow_synthetic)`. With `allow_synthetic=False` and no cache, `get_history()` returns empty (`provenance="unavailable"`) and `get_latest_quote()` raises `ValueError`.
2. **Reviews, Alerts & Assistant ([reviews/agent.py](file:///home/jayaditya/codebase/QuantNiti/src/app/ml/reviews/agent.py), [reviews/tier3_llm.py](file:///home/jayaditya/codebase/QuantNiti/src/app/ml/reviews/tier3_llm.py), [alerts/service.py](file:///home/jayaditya/codebase/QuantNiti/src/app/ml/alerts/service.py), [assistant/context_builder.py](file:///home/jayaditya/codebase/QuantNiti/src/app/ml/assistant/context_builder.py)):**
   - `ReviewVerificationAgent` fixes `total_pnl_pct` unit parity, adds `1W`/`2W`/`4M`/`24M` horizons, uses `adj_close`, and returns `ReviewStatus.FLAGGED` (`actual_return_pct=None`) when `is_synthetic=True`.
   - `tier3_llm.py` checks `os.environ.get("GEMINI_API_KEY")` and sanitizes prompt inputs.
   - `AlertService` removes SEBI-prohibited `"BUY SIGNAL"` / `"SELL SIGNAL"` wording, removes the `abs(mom) > 0.15` pre-filter gap, logs exceptions, and skips `_is_synthetic_or_empty` histories.
   - `RAGContextBuilder._sanitize_text()` sanitizes `regime_data`, `basket_data`, `trust_card`, `target_symbol`, and `backtest_data`.
3. **Backtest & Statutory Friction ([backtest/engine.py](file:///home/jayaditya/codebase/QuantNiti/src/app/core/models.py), [simulation/rebalance.py](file:///home/jayaditya/codebase/QuantNiti/src/app/ml/simulation/rebalance.py)):**
   - `extract_trades()` aligns entry/exit prices to `T+1` return bars and sizes trades by entry-date compounded equity (`RSI Mean Reversion` win rate corrected from `83.33%` → **`66.67%`**).
   - `BacktestRequest.cost_bps` default raised from `5.0` → **`15.0`**; `BacktestEngine.run(..., use_statutory_friction=True)` and `rebalance.py` wire `calculate_indian_statutory_friction()`.
4. **61-Stock LightGBM Purged-CV Verdict & 6M/12M Conformal Calibration ([forecaster.py](file:///home/jayaditya/codebase/QuantNiti/src/app/ml/forecasting/forecaster.py), [allocation.py](file:///home/jayaditya/codebase/QuantNiti/src/app/ml/portfolio/allocation.py), [portfolio/service.py](file:///home/jayaditya/codebase/QuantNiti/src/app/ml/portfolio/service.py)):**
   - Scaled [lgbm_ranker_benchmark.py](file:///home/jayaditya/codebase/QuantNiti/.scratch/ml-audit/lgbm_ranker_benchmark.py) ([lgbm_benchmark_64.json](file:///home/jayaditya/codebase/QuantNiti/.scratch/ml-audit/lgbm_benchmark_64.json)) to 61 eligible NSE stocks (`59–61` active/date). `lgbm_ranker_lambdarank` posted negative OOS RankIC (`-0.0129` 1M, `-0.0439` 3M, `-0.0957` 6M) and failed Quant Gate significance — **rejected from production promotion**.
   - Block-size-adjusted conformal calibration (`n_eff = n_cal / horizon_days` + Student-t finite-block tail floor) lifted empirical 80% OOS coverage (`n=820` stress harness) to **1M `79.39%`**, **3M `81.34%`**, **6M `79.27%`** (and `79.24%` at 12M on 61-stock validation).
   - Added `LIQUIDBEES` residual cash sweep (`liquidbees_price`, `cash_sweep_threshold_pct=5.0%`) and minimum-capital warning (`capital < ₹25,000` or `cash_buffer_pct > 15%`).

### B. Final Verification & Quant Analyst Gatekeeper Verdict
- **Full Test Suite:** `.venv/bin/pytest tests/unit tests/integration -q --tb=short` → **352 passed in 162.02s (0:02:42)** (`8/8` in [test_quant_gate_invariants.py](file:///home/jayaditya/codebase/QuantNiti/tests/unit/test_quant_gate_invariants.py)).
- **Stress Harness v3:** `.venv/bin/python .scratch/ml-audit/stress_harness.py` → **exit 0** (`30.27s`, [final_v3_results.json](file:///home/jayaditya/codebase/QuantNiti/.scratch/ml-audit/final_v3_results.json)).
- **App Driver Check:** `.venv/bin/python .agents/skills/verify/scripts/verify_driver.py doctor` → no live server running on `127.0.0.1:8000` (offline headless environment).
- **Quant Analyst Gatekeeper (`pro`) Final Sign-Off:** **`PASS`** across all 4 subsystems (Data Fallback & Liquidity: `PASS`, Reviews/Alerts/Assistant: `PASS`, Backtest & Friction: `PASS`, Regime/Forecasting/Allocation/LightGBM Rejection: `PASS`).
