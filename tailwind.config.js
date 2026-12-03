/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/frontend/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "oklch(var(--ch-paper) / <alpha-value>)",
          2: "oklch(var(--ch-paper-2) / <alpha-value>)",
          3: "oklch(var(--ch-paper-3) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "oklch(var(--ch-ink) / <alpha-value>)",
          2: "oklch(var(--ch-ink-2) / <alpha-value>)",
          muted: "oklch(var(--ch-muted) / <alpha-value>)",
        },
        rule: {
          DEFAULT: "oklch(var(--ch-rule) / <alpha-value>)",
          strong: "oklch(var(--ch-rule-2) / <alpha-value>)",
        },
        graphite: {
          DEFAULT: "oklch(var(--ch-graphite) / <alpha-value>)",
          2: "oklch(var(--ch-graphite-2) / <alpha-value>)",
          ink: "oklch(var(--ch-graphite-ink) / <alpha-value>)",
          muted: "oklch(var(--ch-graphite-muted) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "oklch(var(--ch-accent) / <alpha-value>)",
          hover: "oklch(var(--ch-accent-deep) / <alpha-value>)",
          dim: "oklch(var(--ch-accent-wash) / <alpha-value>)",
          ink: "oklch(var(--ch-accent-ink) / <alpha-value>)",
          secondary: "oklch(var(--ch-accent-2) / <alpha-value>)",
        },
        profit: {
          DEFAULT: "oklch(var(--ch-profit) / <alpha-value>)",
          dim: "oklch(var(--ch-profit-subtle) / <alpha-value>)",
        },
        loss: {
          DEFAULT: "oklch(var(--ch-loss) / <alpha-value>)",
          dim: "oklch(var(--ch-loss-subtle) / <alpha-value>)",
        },
        warning: {
          DEFAULT: "oklch(var(--ch-warning) / <alpha-value>)",
          subtle: "oklch(var(--ch-warning-subtle) / <alpha-value>)",
        },
      },
      borderRadius: {
        card: "var(--radius-card)",
        input: "var(--radius-input)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        sans: ["var(--font-body)"],
        body: ["var(--font-body)"],
        mono: ["var(--font-outlier)"],
      },
    },
  },
  plugins: [],
};
