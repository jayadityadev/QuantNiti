# QuantNiti — Technical Debt & Deferred Items

**Updated:** 2026-12-15  
**Branch:** `rescue/phase-6-cleanup-docs`

This ledger records runtime-unused modules retained for active test coverage, quarantined legacy tests, and P1/P2 defects documented in [`docs/DEFECT_LEDGER.md`](docs/DEFECT_LEDGER.md) that remain outside the P0 rescue scope.

---

## 1. Runtime-Unused Modules Retained for Active Tests

- **`src/app/data/liquidity.py`** (`LiquidityFilterEngine`, `filter_universe_by_liquidity`, `REFERENCE_LIQUIDITY_METRICS`): Zero callers in `src/app/`, but actively imported and tested by `tests/unit/test_multi_asset_universe.py` and `tests/unit/test_quant_gate_invariants.py`. Retained to avoid breaking verified unit tests.

## 2. Quarantined Legacy Tests (`tests/legacy_quarantine/`)

Tracked in `.ci/test-baseline.json` and excluded via `pyproject.toml` (`norecursedirs`) and `vite.config.ts` (`exclude`):

- `tests/legacy_quarantine/unit/test_review_service.py` (blocked on `P1-6`)
- `tests/legacy_quarantine/unit/test_review_verification_agent.py` (blocked on `P1-6`)
- `tests/legacy_quarantine/integration/test_stream_api.py` (blocked on `P1-5`)
- `tests/legacy_quarantine/frontend/integration/FullAppIntegration.test.tsx` (blocked on `P1-5` / coarse `global.fetch` mock)

## 3. Deferred Defects (P1 / P2)

See [`docs/DEFECT_LEDGER.md`](docs/DEFECT_LEDGER.md) for full reproduction steps and affected files:

- **P1-4:** Smart Alerts & Web Push Subscriptions (dummy VAPID key, write-only `push_subscriptions`, `HoldingRecord` missing `target_weight`).
- **P1-5:** Market Cache Poisoning, Outage 500s & Live SSE Stream Coverage / Threadpool Starvation.
- **P1-6:** Verified User Reviews & Fact-Checking (hardcoded ground-truth returns, Tier 1/2/3 moderation edge cases, schema/DB length mismatch).
- **P1-7:** Auth Lifecycle, Session Expiry & Database Migration / Persistence Drift (no `/api/auth/logout`, missing `downgrade()` in Alembic migrations).
- **P1-8:** Quant Lab Backtesting, Shootout & Compounding (regime look-ahead bias, shootout error stripping, step-up SIP alpha distortion).
- **P2-9:** Frontend Modal Navigation Races, Negative P&L Sign Drop & Guest Portfolio Flow.
- **P2-10:** Deployment, Fresh-Clone Boot & Android APK / PWA Packaging Failures.
