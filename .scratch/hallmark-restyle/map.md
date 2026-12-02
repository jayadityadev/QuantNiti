# Wayfinder Map: QuantNiti Structural UI Revamp (`feat/hallmark-restyle`)

## Destination

Deliver a complete `full` (`--scope app`) Hallmark structural UI revamp of `src/frontend/` on `feat/hallmark-restyle` (branched cleanly from `main`), preserving all 6 routes, 140 handlers, 27 test hooks, and 8 IDs recorded in `.hallmark/before.json`, verified via TypeScript, Vite build, Vitest, `sloplint --kept`, Antigravity browser checks (desktop `1440×900` + mobile `390×844`), and WSL2 `opencode` cross-vendor audit, with a complete `.hallmark/BACKEND_HANDOFF.md`.

## Notes

- **Theme:** Hallmark Cobalt (`deal 1/3`, `genre: modern-minimal`, `posture: restrained`, dual light/dark mode via `[data-theme="dark"]`).
- **WSL2 Toolchain:** Pure Linux WSL2 `fnm` binaries (`node v26.13.1`, `npm 11.20.0`, `opencode 1.19.6`), `.venv/bin/uvicorn` on `:8000`, Vite dev server on `:5173`.
- **Standards:** Hallmark Floor + `typescript-best-practices` (zero `any` in modified modules, strict props, discriminated unions where appropriate) + `poteto-mode` minimal-diff discipline.

## Decisions so far

- [Pre-flight & Branch Alignment](issues/01-preflight-and-theme.md): Branched `feat/hallmark-restyle` from `main` (`82d7dd0`), captured `.hallmark/before.json`, dealt Hallmark `Cobalt` (`1/3`) and generated base scaffold.
- [Phase A & Phase B UI Revamp](issues/02-phase-a-shell.md): Redesigned app shell, primitives, and all 5 parallel page batches (`Home`, `Explore`, `Learn`, `Grow`, `Portfolio` + landing/onboarding/modals) using Cobalt OKLCH tokens.
- [Verification & Cross-Vendor Audit](issues/03-verification-and-audit.md): Passed `tsc --noEmit`, Vite build, `sloplint --kept` (`0 FAIL, 0 REFLEX, 0 WARN`, all contracts 100% kept), `38/39` Vitest suites, `opencode` review fixes, and dual-viewport Antigravity browser QA.
- [12-Column Bento Grid Refactor](issues/04-bento-grid-refactor.md): Refactored `HomePage` (`lg:grid-cols-12` 3-tier Bento + gateway) and `PortfolioPage`/`DemoPortfolio` (`5+7` summary Bento split), fixed Dark Mode active switcher pill contrast, and passed all static/build/browser QA gates.

## Not yet specified

- None (UI revamp complete; ready for backend alignment against `.hallmark/BACKEND_HANDOFF.md`).

## Out of scope

- Backend Python/FastAPI endpoint changes, ML model changes, and editing existing Vitest test assertions to force passes.
