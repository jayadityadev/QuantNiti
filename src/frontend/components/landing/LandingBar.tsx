import React from "react";
import { useReducedMotion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { Brand } from "../ui/Brand";
import { GetStartedLink, LogInLink } from "./Cta";
import { NAV_LINKS } from "./landingData";
import { scrollToId } from "./scrollTo";

/** Slim top bar of the landing page. Its height (h-14) is what --story-top is set to on the landing root. */
export const LandingBar: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  const { theme, toggleTheme } = useTheme();
  return (
    <header className="sticky top-0 z-40 h-14 w-full border-b border-graphite-muted/25 bg-graphite text-graphite-ink">
      <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
        <Brand tone="dark" />
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((l) => (
            <button
              key={l.target}
              type="button"
              onClick={() => scrollToId(l.target, reduce)}
              className="min-h-[44px] rounded-input px-3 text-sm text-graphite-ink/80 transition-colors duration-[150ms] hover:text-graphite-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-secondary motion-reduce:transition-none"
            >
              {l.label}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            className="hidden h-11 w-11 items-center justify-center rounded-input text-graphite-ink/80 hover:text-graphite-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-secondary sm:flex"
          >
            {theme === "light" ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
          </button>
          <LogInLink tone="dark" />
          <GetStartedLink tone="dark" size="sm" />
        </div>
      </div>
    </header>
  );
};
