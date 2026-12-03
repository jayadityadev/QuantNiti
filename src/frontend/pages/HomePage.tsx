import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { GraduationCap, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { MarketPulse } from "../components/home/MarketPulse";
import { RegimeRadar } from "../components/home/RegimeRadar";
import { AdaptiveHomeCard } from "../components/home/AdaptiveHomeCard";
import { TopRecommendations } from "../components/home/TopRecommendations";
import { CompoundingVisualizer } from "../components/home/CompoundingVisualizer";
import { LearningHub } from "../components/learn/LearningHub";
import { VideoFacades } from "../components/learn/VideoFacades";
import { GlassCard } from "../components/ui/GlassCard";

const containerVariants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const itemVariants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
  },
};

export const HomePage: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      variants={shouldReduceMotion ? undefined : containerVariants}
      initial={shouldReduceMotion ? false : "initial"}
      animate="animate"
      className="w-full max-w-7xl mx-auto flex flex-col gap-5 p-4 md:p-6"
    >
      <h1 className="sr-only">Home Page</h1>

      {/* 12-Column Asymmetric Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Tier 1 Left Rail (5 cols): Live Index Pulse + Adaptive Portfolio/Journey Card */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <motion.div variants={shouldReduceMotion ? undefined : itemVariants}>
            <MarketPulse />
          </motion.div>
          <motion.div
            variants={shouldReduceMotion ? undefined : itemVariants}
            className="flex-1 flex"
          >
            <AdaptiveHomeCard className="w-full h-full justify-between" />
          </motion.div>
        </div>

        {/* Tier 1 Focal Stage (7 cols): Macroeconomic Regime Radar */}
        <motion.div
          variants={shouldReduceMotion ? undefined : itemVariants}
          className="lg:col-span-7 flex"
        >
          <RegimeRadar className="w-full h-full justify-between" />
        </motion.div>

        {/* Tier 2 Left (5 cols): Top Curated Regime Picks */}
        <motion.div
          variants={shouldReduceMotion ? undefined : itemVariants}
          className="lg:col-span-5 flex"
        >
          <TopRecommendations className="w-full h-full justify-between" />
        </motion.div>

        {/* Tier 2 Right (7 cols): Interactive SIP Compounding Simulator */}
        <motion.div
          variants={shouldReduceMotion ? undefined : itemVariants}
          className="lg:col-span-7 flex"
        >
          <CompoundingVisualizer className="w-full h-full justify-between" />
        </motion.div>

        {/* Tier 3 Left (7 cols): Financial Learning Hub Carousel */}
        <motion.div
          variants={shouldReduceMotion ? undefined : itemVariants}
          className="lg:col-span-7 flex"
        >
          <LearningHub className="w-full h-full justify-between" />
        </motion.div>

        {/* Tier 3 Right (5 cols): Video Explainers & Masterclasses */}
        <motion.div
          variants={shouldReduceMotion ? undefined : itemVariants}
          className="lg:col-span-5 flex"
        >
          <VideoFacades className="w-full h-full justify-between" />
        </motion.div>

        {/* Tier 4 Full-Span Gateway Strip (12 cols): Quant Mastery Lab */}
        <motion.div
          variants={shouldReduceMotion ? undefined : itemVariants}
          className="lg:col-span-12"
        >
          <Link
            to="/learn"
            className="block group rounded-card active:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            <GlassCard className="p-4 flex items-center justify-between border-rule group-hover:border-accent/50 transition-colors duration-150">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-input bg-accent-dim flex items-center justify-center text-accent motion-safe:transition-transform motion-safe:group-hover:scale-105 motion-reduce:transition-none">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-ink group-hover:text-accent transition-colors duration-150">
                    Quant Mastery Lab
                  </h3>
                  <p className="font-body text-xs text-ink-muted">
                    Compare 5 algorithmic trading strategies and watch masterclasses.
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-accent shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1 motion-reduce:transition-none" />
            </GlassCard>
          </Link>
        </motion.div>
      </div>
    </motion.div>
  );
};
