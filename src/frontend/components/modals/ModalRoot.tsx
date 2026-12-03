import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Bot } from "lucide-react";
import { selectActivePortfolio, useAppStore } from "../../store/useAppStore";
import { NitiBotModal } from "./NitiBotModal";
import { NotificationDrawer } from "./NotificationDrawer";
import { WriteReviewModal } from "./WriteReviewModal";
import { ConceptDetailModal, ConceptDetailData } from "./ConceptDetailModal";
import { CompetitorBenchmarkModal } from "./CompetitorBenchmarkModal";
import { OrderSheetModal } from "./OrderSheetModal";
import type { PortfolioData } from "../portfolio/demoPortfolioData";

const PortfolioReportCard = React.lazy(() =>
  import("./PortfolioReportCard").then((mod) => ({
    default: mod.PortfolioReportCard,
  }))
);

interface ModalPayloadShape {
  targetType?: "stock" | "basket" | "portfolio" | "strategy" | "platform";
  targetId?: string;
  onSuccess?: () => void;
  concept?: ConceptDetailData | null;
  portfolio?: PortfolioData | null;
}

export const ModalRoot: React.FC = () => {
  const activeModal = useAppStore((state) => state.activeModal);
  const modalPayload = useAppStore((state) => state.modalPayload);
  const closeModal = useAppStore((state) => state.closeModal);
  const openModal = useAppStore((state) => state.openModal);
  const activePortfolio = useAppStore(selectActivePortfolio);
  const portfolios = useAppStore((state) => state.portfolios);
  const navigate = useNavigate();

  // Android back gesture (popstate) closes topmost open modal
  useEffect(() => {
    const handlePopState = () => {
      if (activeModal) {
        closeModal();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [activeModal, closeModal]);

  const payload = (modalPayload ?? null) as ModalPayloadShape | null;
  const currentPortfolio = ((activePortfolio ?? portfolios[0] ?? null) as unknown) as PortfolioData | null;

  return (
    <>
      {/* 1. NitiBot AI Assistant Modal */}
      <NitiBotModal
        isOpen={activeModal === "nitibot"}
        onClose={closeModal}
      />

      {/* 2. Smart Notification Drawer */}
      <NotificationDrawer
        isOpen={activeModal === "notifications"}
        onClose={closeModal}
      />

      {/* 3. Write Verified Review Modal */}
      <WriteReviewModal
        isOpen={activeModal === "review"}
        onClose={closeModal}
        targetType={payload?.targetType}
        targetId={payload?.targetId}
        onSuccess={modalPayload?.onSuccess}
      />

      {/* 4. Financial Literacy Concept Detail Modal */}
      <ConceptDetailModal
        isOpen={activeModal === "concept"}
        onClose={closeModal}
        concept={payload?.concept}
      />

      {/* 5. Competitor Benchmark Modal */}
      <CompetitorBenchmarkModal
        isOpen={activeModal === "competitors"}
        onClose={closeModal}
        onNavigateToGrow={() => {
          closeModal();
          navigate("/grow");
        }}
      />

      {/* 6. 1-Click Broker Order Sheet Modal */}
      <OrderSheetModal
        isOpen={activeModal === "orderSheet"}
        onClose={closeModal}
        portfolio={payload?.portfolio || currentPortfolio}
      />

      {/* 7. Portfolio Audit Report Card */}
      <React.Suspense fallback={null}>
        <PortfolioReportCard
          isOpen={activeModal === "reportCard"}
          onClose={closeModal}
          portfolio={payload?.portfolio || currentPortfolio}
        />
      </React.Suspense>

      {/* 8. Floating NitiBot FAB button (Mobile only: desktop uses sidebar launcher) */}
      <div className="md:hidden fixed bottom-24 right-4 z-40">
        <button
          type="button"
          onClick={() => openModal("nitibot")}
          aria-label="Ask NitiBot AI"
          title="Ask NitiBot AI"
          className="group relative flex items-center justify-center w-12 h-12 rounded-card bg-accent text-accent-ink border border-accent-hover/30 shadow-card hover:bg-accent-hover motion-safe:hover:scale-105 active:scale-95 motion-safe:transition-transform motion-reduce:transition-none duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
        >
          <Bot
            className="w-5 h-5 motion-safe:transition-transform motion-reduce:transition-none motion-safe:group-hover:rotate-6"
            aria-hidden="true"
          />
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-profit border-2 border-paper" />
        </button>
      </div>
    </>
  );
};
