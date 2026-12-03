import React from "react";
import { Link } from "react-router-dom";
import { BRAND_ICON_URL } from "./brandIcon";

/** Logo plus wordmark. Links to the landing page unless `to` says otherwise. */
export const Brand: React.FC<{ to?: string; tone?: "light" | "dark"; className?: string }> = ({ to = "/", tone = "light", className = "" }) => (
  <Link
    to={to}
    aria-label="QuantNiti"
    className={`inline-flex items-center gap-2.5 rounded-input focus-visible:outline-none focus-visible:ring-2 ${
      tone === "dark" ? "text-graphite-ink focus-visible:ring-accent-secondary" : "text-ink focus-visible:ring-accent"
    } ${className}`}
  >
    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-input border border-rule bg-paper-2">
      <img src={BRAND_ICON_URL} alt="" className="h-full w-full object-cover" />
    </span>
    <span className="font-display text-base font-semibold tracking-tight">QuantNiti</span>
  </Link>
);
