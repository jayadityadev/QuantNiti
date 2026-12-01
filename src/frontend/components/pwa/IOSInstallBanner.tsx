import React, { useState, useEffect } from "react";
import { Share, PlusSquare, X, Smartphone } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  isIOSSafariBannerEligible,
  dismissIOSSafariBanner,
} from "../../services/pwaService";

interface IOSInstallBannerProps {
  forceShow?: boolean;
}

export const IOSInstallBanner: React.FC<IOSInstallBannerProps> = ({ forceShow = false }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (forceShow || isIOSSafariBannerEligible()) {
      setIsVisible(true);
    }
  }, [forceShow]);

  const handleDismiss = () => {
    dismissIOSSafariBanner();
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.aside
          aria-label="iOS Safari Install Instructions"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-20 left-4 right-4 max-w-[488px] mx-auto z-40 p-4 rounded-card bg-graphite border border-rule-strong text-graphite-ink"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-input bg-graphite-2 border border-rule-strong/40 flex items-center justify-center text-accent-secondary shrink-0 mt-0.5">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="font-display text-xs font-semibold text-graphite-ink tracking-tight">
                  Install QuantNiti on iPhone
                </h4>
                <p className="text-xs text-graphite-muted leading-relaxed">
                  Install for fullscreen regime alerts and market tools. Tap{" "}
                  <span className="inline-flex items-center gap-0.5 font-medium text-accent-secondary px-1.5 py-0.5 rounded-[4px] bg-graphite-2">
                    <Share className="w-3 h-3 inline" /> Share
                  </span>{" "}
                  below, then select{" "}
                  <span className="inline-flex items-center gap-0.5 font-medium text-accent-secondary px-1.5 py-0.5 rounded-[4px] bg-graphite-2">
                    <PlusSquare className="w-3 h-3 inline" /> Add to Home Screen
                  </span>
                  .
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss iOS Install Banner"
              className="p-1.5 rounded-input text-graphite-muted hover:text-graphite-ink hover:bg-graphite-2 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
