/* Hallmark · Cobalt tokens only · "The receipt": the in-app home of the story that also opens the public landing page */
import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDown, ArrowRight } from "lucide-react";
import { EvidenceSection } from "../components/architecture/EvidenceSections";
import { Story } from "../components/architecture/Story";
import { INNER, StoryHeadline, TONES } from "../components/architecture/storyUi";
import { StoryHeroIllustration } from "../components/architecture/StoryIllustrations";
import { PrimaryButton } from "../components/ui/PrimaryButton";

const dark = TONES.dark;
/* height of the in-app header the story's chapter bar sits under */
const APP_HEADER_HEIGHT = "53px";

export const ArchitecturePage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="bg-paper text-ink">
      <Story
        topOffset={APP_HEADER_HEIGHT}
        opening={(start) => (
          <section
            id="story-open"
            aria-labelledby="story-title"
            className={`relative flex items-center overflow-hidden md:min-h-[calc(100svh-56px)] ${dark.band} ${dark.text}`}
          >
            <div className={`${INNER} py-10 sm:py-20`}>
              <StoryHeadline id="story-title" />
              <div className="mt-6 grid items-end gap-6 sm:mt-8 sm:gap-8 lg:grid-cols-12">
                <p className="max-w-xl text-lg leading-relaxed text-graphite-ink/80 lg:col-span-6">
                  Every recommendation passes through a safe data foundation and four checks before it reaches your
                  money. Scroll to follow one from raw prices to your portfolio, then read the receipt.
                </p>
                <div className="lg:col-span-6">
                  <StoryHeroIllustration tone="dark" />
                </div>
              </div>
              <button
                type="button"
                onClick={start}
                className={`mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-input bg-accent-secondary px-5 text-base font-medium text-graphite transition-transform duration-[150ms] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:mt-8 ${dark.focus}`}
              >
                Follow one recommendation
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}
        after={
          <EvidenceSection>
            <div className="flex flex-col gap-8 rounded-card bg-graphite p-8 text-graphite-ink sm:p-12 lg:flex-row lg:items-center lg:justify-between">
              <p className="max-w-md font-display text-2xl font-semibold leading-tight tracking-tight text-balance sm:text-3xl">
                Now see it work on your own money.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => navigate("/grow")}
                  className={`min-h-[48px] rounded-input border border-graphite-muted/60 px-5 text-base font-medium text-graphite-ink transition-[transform,background-color] duration-[150ms] hover:bg-graphite-2 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${dark.focus}`}
                >
                  Build Portfolio
                </button>
                <PrimaryButton onClick={() => navigate("/home")} className="min-h-[48px] shrink-0">
                  <span className="inline-flex items-center gap-1.5">
                    Explore Live Signals
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </PrimaryButton>
              </div>
            </div>
          </EvidenceSection>
        }
      />
    </div>
  );
};

export default ArchitecturePage;
