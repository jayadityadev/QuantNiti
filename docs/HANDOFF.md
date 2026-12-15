# QuantNiti — Rescue Handoff

**Updated:** 2026-12-15T08:03:00Z  
**Active Branch:** `rescue/P0-1-fix`  
**Baseline Tag:** `pre-rescue-baseline` (`c08c9a2`)

## Completed Phases & Slices

| Phase / Slice | Branch | Commit(s) | Status |
|---|---|---|---|
| Phase 1: Quarantine & Baseline Lock | `rescue/phase-1-audit` | `287a92a` | DONE |
| Phase 2: System Cartography | `rescue/phase-1-audit` | `7aa9dfd` | DONE |
| Phase 3: Forensic Test Triage | `rescue/phase-3-test-triage` | `85ffb53` | DONE |
| P0-1 Phase 4: Characterization Tests | `rescue/P0-1-tests` | `76154d8` | DONE |
| P0-1 Phase 5: Strangler-Fig Repair | `rescue/P0-1-fix` | `8e3b183` | DONE |

## Verified Test Counts (Latest Run on `rescue/P0-1-fix`)

- **`uv run pytest -q`**: `482 passed` (exit code `0`)
- **`npm run typecheck`**: `tsc --noEmit && tsc --noEmit -p tsconfig.test.json` (exit code `0`)
- **`npx vitest run`**: `52 passed (52)` files, `337 passed (337)` tests (exit code `0`)
- **`.ci/test-baseline.json`**: `pytest_collected=482`, `pytest_passed=482`, `vitest_passed=337`

## Browser UI Verification (P0-1)

- Verified `http://localhost:5173/static/dist/#/portfolio` via `browser` subagent on desktop (`1280x800`) and mobile (`390x844`):
  - Zero uncaught console or page errors.
  - Zero horizontal overflow on both viewports.
  - Portfolio valuation summary, compounding trajectory Chart.js canvas, risk strip, and responsive holdings table rendered cleanly.

## Key Changes in P0-1 (`8e3b183`)

- **`src/app/ml/simulation/service.py`**: Separated `get_portfolio()` (`update_regime=False`, `allow_create=False`) and `_refresh_portfolio(..., persist=False, update_regime=False)` so ordinary MTM reads no longer mask regime shifts; added empty/zero-share target guard (`MarketDataUnavailableError` -> 503); added Hamilton integer-paise `divmod` fee apportionment for rebalance `TransactionRecord` rows.
- **`src/app/ml/simulation/rebalance.py`**: Added `_aggregate_holdings_by_symbol`, consistent `resolved_prices` paise normalization, friction cash-reserve & iterative BUY trimming in `compute_rebalance_diff`, and integer-paise cost-basis + strict cash conservation in `execute_rebalance`.
- **`src/app/data/storage.py` & `src/app/schemas/portfolio.py` & `src/app/api/app.py`**: Added `PortfolioNotFoundError` (`allow_create=False` anti-resurrection), `PrivateAttr` `_persisted_updated_at` optimistic concurrency control (`ConcurrentPortfolioUpdateError` -> HTTP 409) preserving the OpenAPI snapshot.
- **`src/app/api/routes/portfolio.py`**: Attached `value_errors_as_bad_request` to `/portfolio/{id}/rebalance` and `/portfolio/{id}/rebalance/apply`.
- **`src/frontend/pages/PortfolioPage.tsx`**: Added `serverPortfolios.refetch()` in `handleApplyRebalance` so compounding projections refresh with post-rebalance `current_value`.

## Next Slice

- **P0-2:** NitiBot AI Assistant (Auth, Rate Limit, Session Isolation, RAG Context)
  1. Branch `rescue/P0-2-tests` from `rescue/P0-1-fix`, write failing characterization tests for P0-2, verify with Codex, and commit.
  2. Branch `rescue/P0-2-fix`, repair P0-2, verify all gates + Codex review + browser UI check, and update `.ci/test-baseline.json` and `docs/HANDOFF.md`.
