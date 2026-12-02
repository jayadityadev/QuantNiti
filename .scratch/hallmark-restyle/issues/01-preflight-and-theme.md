# Ticket 01: Pre-Flight Baseline & Hallmark Theme Selection

Type: research
Status: resolved

## Question

Which branch, redesign depth, and Hallmark theme establish the cleanest baseline and design system for QuantNiti's `src/frontend/` revamp?

## Answer

- **Branch:** `feat/hallmark-restyle` branched directly from `main` (`82d7dd0`).
- **Depth:** `full` (`--scope app`) per user confirmation.
- **Theme:** `cobalt` (`deal 1/3`, seed `quantitative-indian-equity-portfolio-6b76·7f11a31e·2026-12-01·r0`, light paper `oklch(98.6% 0.005 250)`, Familjen Grotesk + IBM Plex Sans + JetBrains Mono, electric cobalt accent `oklch(52% 0.19 258)`), extended with paired `[data-theme="dark"]` OKLCH tokens per `dark-mode.md`.
- **Wiring Baseline:** `.hallmark/before.json` recorded 6 links, 1 field, 140 handlers, 27 test hooks, 8 IDs (`0 FAIL`, `22 REFLEX`, `67 WARN`).
