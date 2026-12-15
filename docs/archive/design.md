# Design: QuantNiti

The locked system. Every Hallmark run reads this first and all pages share it.

## System
- Genre: modern-minimal
- Shape of the app: app screen (`--scope app`, `redesign: full`, `modes: light+dark`)
- Theme: Cobalt (deal 1/3, seed `quantitative-indian-equity-portfolio-6b76·7f11a31e·2026-12-01·r0`)
- Axes: light/grotesk-sans/cool · posture: restrained

## Tokens
`src/frontend/tokens.css` is the source of truth. Tailwind maps all utilities (`bg-paper`, `bg-paper-2`, `bg-paper-3`, `text-ink`, `text-ink-2`, `text-ink-muted`, `border-rule`, `border-rule-strong`, `bg-accent`, `text-accent`, `text-accent-ink`, `bg-accent-dim`, `text-profit`, `bg-profit-dim`, `text-loss`, `bg-loss-dim`, `text-warning`, `bg-warning-subtle`, `font-display`, `font-body`, `font-mono`, `rounded-card`, `rounded-input`) directly to CSS custom properties.

- Never use literal hex colors or Tailwind stock swatches (`violet-*`, `purple-*`, `indigo-*`, `teal-*`, `slate-*`, `emerald-*`, `rose-*`) in new or redesigned components—always use semantic tokens.
- Never nest a bordered card inside a bordered card (Gate 4); climb the surface ladder (`paper` -> hairline `border-rule` -> tinted well `bg-paper-2` / `bg-paper-3` -> crisp `GlassCard` with `bg-[var(--bg-card)] border border-rule shadow-card`).
- Never use `font-mono` on labels, headings, or explanatory copy (Gate 64); reserve `font-mono font-tabular` strictly for numeric figures, prices, percentages, and stock tickers.
- Never use `animate-bounce`, `transition-all`, or `backdrop-blur` glass bloat on cards/modals.

## Controls
- Primary: `bg-accent text-accent-ink rounded-input` · 40px–44px target height · instant `:focus-visible` ring
- Secondary / Ghost: `border border-rule bg-transparent text-ink hover:bg-paper-2` or `text-accent hover:bg-accent-dim`
- Chips / Tabs: `rounded-full` or `rounded-input` with `bg-ink text-paper dark:bg-accent dark:text-accent-ink` when active, `whitespace-nowrap`

## Motion
- Character: crisp and functional (`--dur-micro: 120ms`, `--dur-short: 220ms`, `--ease-out`), `transform` and `opacity` only, full `prefers-reduced-motion` parity.
