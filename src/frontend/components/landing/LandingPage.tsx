import React from "react";
import { useReducedMotion } from "framer-motion";
import { EvidenceSection } from "../architecture/EvidenceSections";
import { Story } from "../architecture/Story";
import { CostSlider } from "./CostSlider";
import { FaqSection } from "./FaqSection";
import { FinalCta } from "./FinalCta";
import { GetStartedLink } from "./Cta";
import { LandingBar } from "./LandingBar";
import { LandingFooter } from "./LandingFooter";
import { LandingHero } from "./LandingHero";
import { PersonaTeaser } from "./PersonaTeaser";
import { ProblemSection } from "./ProblemSection";
import { ProductTour } from "./ProductTour";
import { scrollToId } from "./scrollTo";

/* Height of LandingBar (h-14). The story's chapter bar sticks below it. */
const BAR_HEIGHT = "3.5rem";

/** Public landing page: the receipt story, extended with the problem, the product, a cost slider, a profile teaser and a FAQ. */
export const LandingPage: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className="bg-paper text-ink" style={{ "--story-top": BAR_HEIGHT } as React.CSSProperties}>
      <LandingBar />
      <main>
        <Story
          opening={() => <LandingHero onSeeHow={() => scrollToId("chapter-0", reduce)} />}
          before={<ProblemSection />}
          receiptAction={<GetStartedLink tone="dark" />}
        />
        <EvidenceSection />
        <ProductTour />
        <CostSlider />
        <PersonaTeaser />
        <FaqSection />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
