import React from "react";
import { INNER, Reveal } from "../architecture/storyUi";
import { ExploreLink, GetStartedLink, LogInLink } from "./Cta";

export const FinalCta: React.FC = () => (
  <section aria-labelledby="final-title" className="bg-accent text-accent-ink">
    <div className={`${INNER} py-24 sm:py-32 lg:py-40`}>
      <Reveal>
        <h2 id="final-title" className="max-w-4xl font-display text-[clamp(2.6rem,7vw,5.5rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-balance">
          Follow your first recommendation.
        </h2>
        <div className="mt-10 flex flex-col items-start gap-3 sm:mt-14 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <GetStartedLink tone="cobalt" />
          <LogInLink tone="cobalt" large />
          <ExploreLink tone="cobalt" />
        </div>
      </Reveal>
    </div>
  </section>
);
