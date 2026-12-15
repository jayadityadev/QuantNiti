# QuantNiti — Rescue Handoff

**Updated:** 2026-12-15T16:06:00Z  
**Active Branch:** `rescue/P0-3-fix`  
**Baseline Tag:** `pre-rescue-baseline` (`c08c9a2`)

## Completed Phases & Slices

| Phase / Slice | Branch | Commit(s) | Status |
|---|---|---|---|
| Phase 1: Quarantine & Baseline Lock | `rescue/phase-1-audit` | `287a92a` | DONE |
| Phase 2: System Cartography | `rescue/phase-1-audit` | `7aa9dfd` | DONE |
| Phase 3: Forensic Test Triage | `rescue/phase-3-test-triage` | `85ffb53` | DONE |
| P0-1 Phase 4: Characterization Tests | `rescue/P0-1-tests` | `76154d8` | DONE |
| P0-1 Phase 5: Strangler-Fig Repair | `rescue/P0-1-fix` | `8e3b183`, `8155488` | DONE |
| P0-2 Phase 4: Characterization Tests | `rescue/P0-2-tests` | `b94fbd6` | DONE |
| P0-2 Phase 5: Strangler-Fig Repair | `rescue/P0-2-fix` | `7e174e4` | DONE |
| P0-3 Phase 4: Characterization Tests | `rescue/P0-3-tests` | `2a55b95` | DONE |
| P0-3 Phase 5: Strangler-Fig Repair | `rescue/P0-3-fix` | pending commit | DONE |

## Verified Test Counts (Latest Run on `rescue/P0-3-fix`)

- **`uv run pytest -q`**: `499 passed` (exit code `0`)
- **`npm run typecheck`**: `tsc --noEmit && tsc --noEmit -p tsconfig.test.json` (exit code `0`)
- **`npx vitest run`**: `54 passed (54)` files, `341 passed (341)` tests (exit code `0`)
- **`.ci/test-baseline.json`**: `pytest_collected=499`, `pytest_passed=499`, `vitest_passed=341`

## Browser UI Verification (P0-3)

- Verified `http://localhost:5173/static/dist/#/grow` via `browser` subagent on desktop (`1280x800`) and mobile (`390x844`):
  - Zero console or uncaught page errors.
  - Zero horizontal overflow on both viewports (`1280x800` and `390x844`).
  - `Step2Horizon` slider initialized to `6` (`6 Months (180 Days)`), dragged to `24` (`24 Months (2.0 Y)`), and submitted `POST /api/grow/recommend` returning `200 OK` with `24M` horizon and `8` assets on Step 4.

## Key Changes in P0-3

- **`src/app/schemas/basket.py`**: Added `parse_horizon_months` and `horizon_to_days` supporting `1M`–`36M` (rejecting `<1M`, `>36M`, and malformed inputs with `422`) while preserving the `BasketRecommendationRequest` OpenAPI contract snapshot.
- **`src/app/ml/portfolio/growth_calculator.py`**: Added `interpolate_forecast_cone` (linear interpolation for `1M`–`12M`, compounded base + `sqrt(years)` spread for `>12M`–`36M`), `compute_empirical_directional_hit_rate` (causal 70/30 drift-momentum + `Beta(5,5)` shrinkage), `_interpolate_oos_hit_rate` (with 5-year OOS study provenance), `ESG_CONSCIOUS` drawdown limit, and removed the `₹500` annualized fee-savings floor so Trust Card savings scale proportionally with capital and horizon.
- **`src/app/ml/portfolio/service.py`**: Added `RiskPersona.ESG_CONSCIOUS` candidate scoring (`0.55 * suitability + 0.45 * esg_composite` with `<55` penalty), `MarketDataUnavailableError` (`503`) guards on stock-history outages and empty allocations, interpolated `growth_base_pct`, and wired empirical hit-rate/lookback into `build_trust_card_pillars`.
- **`src/frontend/components/grow/Step2Horizon.tsx`**: Synced `customMonths` and `isCustomMode` with the `horizon` prop (initializing to `6` instead of `9` on default `6M`, syncing back on preset clicks, clamping `[1, 36]`).
- **`tests/unit/test_basket_growth_calculator.py` & `tests/integration/test_grow_service.py`**: Restored `test_build_trust_card_pillars` (removing `tests/legacy_quarantine/unit/test_basket_growth_calculator.py`) and updated `test_grow_service_invalid_inputs_raise_error` to probe `"0M"`, `"37M"`, `"5Y"`.

## Next Slice

- **Phase 6:** Repo Cleaning & Docs Rebuild (final quarantine cleanup, architecture/README sync, and full verification).
