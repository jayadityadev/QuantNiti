# QuantNiti — Rescue Handoff

**Updated:** 2026-12-15T16:22:00Z  
**Active Branch:** `rescue/phase-6-cleanup-docs`  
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
| P0-3 Phase 5: Strangler-Fig Repair | `rescue/P0-3-fix` | `6a74d88` | DONE |
| Phase 6: Repo Cleaning & Docs Rebuild | `rescue/phase-6-cleanup-docs` | `cf6c8bd`, `528abc1`, `a50380b`, `006cd57` | DONE |

## Verified Test & Integrity Gates (Latest Run on `rescue/phase-6-cleanup-docs`)

- **`uv run pytest -q`**: `499 passed` (exit code `0`)
- **`npm run typecheck`**: `tsc --noEmit && tsc --noEmit -p tsconfig.test.json` (exit code `0`)
- **`npx vitest run`**: `54 passed (54)` files, `341 passed (341)` tests (exit code `0`)
- **`uv run python scripts/check_doc_paths.py`**: `OK: verified 112 path references across 2 docs` (exit code `0`)
- **`.ci/test-baseline.json`**: `pytest_collected=499`, `pytest_passed=499`, `vitest_passed=341`

## Key Changes in Phase 6

- **Dead Clutter Removal:** Removed `.scratch/`, orphaned root `./quantniti.db`, duplicate `src/app/static/icon.svg`, and stale `.pyc` files for deleted modules; cleaned `.scratch` from `pyproject.toml` `norecursedirs`. Retained `src/app/data/liquidity.py` (active unit test dependency) and logged it in `docs/TECH_DEBT.md`.
- **Legacy Docs Archived (`docs/archive/`):** Moved `CONTEXT.md`, `design.md`, legacy `README.md`, and obsolete `docs/` files/subdirectories (`ARCHITECTURE.md`, `HOSTING_AND_SCALABILITY.md`, `ML_PIPELINE.md`, `PRD.md`, `RESEARCH_PAPER_MASTER_DOSSIER.md`, `USER_GUIDE.md`, `academic_docs/`, `adr/`, `agents/`, `pdfs/`, `research/`, `research_paper/`, `review/`) via `git mv`.
- **Rebuilt Verified Docs:**
  - `docs/openapi.json`: Exported live OpenAPI 3.1.0 schema (`45` paths) from `app.api.app:create_app()`.
  - `README.md`: Rebuilt concise setup, run, test, and environment variable guide from actual code.
  - `docs/ARCHITECTURE.md`: Rebuilt concise system architecture from `docs/SYSTEM_MAP.md` and post-rescue `P0-1`, `P0-2`, `P0-3` code.
  - `docs/TECH_DEBT.md`: Logged `src/app/data/liquidity.py`, quarantined tests, and deferred `P1`/`P2` items.
- **Doc-Path Integrity CI Gate:** Added `scripts/check_doc_paths.py` and wired it into `.github/workflows/ci-integrity.yml`.
