import React from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { Brand } from "../ui/Brand";
import { INNER } from "../architecture/storyUi";
import { APP_VERSION, DISCLAIMER, NAV_LINKS } from "./landingData";
import { scrollToId } from "./scrollTo";

const LINK =
  "inline-flex min-h-[44px] items-center rounded-input text-base text-graphite-ink/80 hover:text-graphite-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-secondary";

export const LandingFooter: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  return (
    <footer className="border-t border-graphite-muted/25 bg-graphite text-graphite-ink">
      <div className={`${INNER} py-16 sm:py-20`}>
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Brand tone="dark" />
            <p className="mt-5 max-w-sm text-base leading-relaxed text-graphite-muted">{DISCLAIMER}</p>
          </div>
          <nav aria-label="Product" className="lg:col-span-3 lg:col-start-7">
            <p className="text-sm font-medium text-graphite-muted">Product</p>
            <ul className="m-0 mt-3 list-none p-0">
              {NAV_LINKS.map((l) => (
                <li key={l.target}>
                  <button type="button" onClick={() => scrollToId(l.target, reduce)} className={LINK}>
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Account" className="lg:col-span-3">
            <p className="text-sm font-medium text-graphite-muted">Account</p>
            <ul className="m-0 mt-3 list-none p-0">
              <li>
                <Link to="/signup" className={LINK}>
                  Get started
                </Link>
              </li>
              <li>
                <Link to="/login" className={LINK}>
                  Log in
                </Link>
              </li>
              <li>
                <Link to="/onboarding" className={LINK}>
                  Explore without an account
                </Link>
              </li>
            </ul>
          </nav>
        </div>
        <p className="mt-14 border-t border-graphite-muted/25 pt-6 font-mono text-xs text-graphite-muted">QuantNiti v{APP_VERSION}</p>
      </div>
    </footer>
  );
};
