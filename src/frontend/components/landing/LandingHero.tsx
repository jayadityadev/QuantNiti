import React from "react";
import { INNER, StoryHeadline, TONES } from "../architecture/storyUi";
import { STORY_LEDE } from "../architecture/storyData";
import { StoryHeroIllustration } from "../architecture/StoryIllustrations";
import { ExploreLink, GetStartedLink } from "./Cta";

const dark = TONES.dark;

export const LandingHero: React.FC<{ onSeeHow: () => void }> = ({ onSeeHow }) => {
  return (
    <section
      id="top"
      aria-labelledby="landing-title"
      className={`relative flex items-center overflow-hidden md:min-h-[calc(100svh-var(--story-top))] ${dark.band} ${dark.text}`}
    >
      <div className={`${INNER} py-12 sm:py-20`}>
        <StoryHeadline id="landing-title" />
        <div className="mt-6 grid items-end gap-8 sm:mt-8 lg:grid-cols-12">
          <p className="max-w-xl text-lg leading-relaxed text-graphite-ink/80 lg:col-span-6">
            {STORY_LEDE} Built for retail investors in India, with every step shown.
          </p>
          <div className="lg:col-span-6">
            <StoryHeroIllustration tone="dark" />
          </div>
        </div>
        <div className="mt-8 flex flex-col items-start gap-3 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <GetStartedLink tone="dark" />
          <button
            type="button"
            onClick={onSeeHow}
            className={`min-h-[52px] rounded-input border border-graphite-muted/60 px-6 text-base font-medium text-graphite-ink transition-[transform,background-color] duration-[150ms] hover:bg-graphite-2 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${dark.focus}`}
          >
            See how it works
          </button>
          <ExploreLink tone="dark" />
        </div>
      </div>
    </section>
  );
};
