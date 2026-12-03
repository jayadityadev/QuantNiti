import React from "react";
import { useReducedMotion } from "framer-motion";
import { EvidenceSection } from "../components/architecture/EvidenceSections";
import { Story } from "../components/architecture/Story";
import { AuthNotice } from "../components/landing/AuthNotice";
import { CostSlider } from "../components/landing/CostSlider";
import { FaqSection } from "../components/landing/FaqSection";
import { FinalCta } from "../components/landing/FinalCta";
import { GetStartedLink } from "../components/landing/Cta";
import { LandingBar } from "../components/landing/LandingBar";
import { LandingFooter } from "../components/landing/LandingFooter";
import { LandingHero } from "../components/landing/LandingHero";
import { PersonaTeaser } from "../components/landing/PersonaTeaser";
import { ProblemSection } from "../components/landing/ProblemSection";
import { ProductTour } from "../components/landing/ProductTour";
import { scrollToId } from "../components/landing/scrollTo";

/* Height of LandingBar (h-14). The story's chapter bar sticks below it. */
const BAR_HEIGHT = "3.5rem";

/** Public landing page: the receipt story, extended with the problem, the product, a cost slider, a profile teaser and a FAQ. */
export const LandingPage: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className="bg-paper text-ink" style={{ "--story-top": BAR_HEIGHT } as React.CSSProperties}>
      <AuthNotice />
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
