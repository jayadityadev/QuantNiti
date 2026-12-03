import React from "react";
import { BookOpen, CheckCircle, Award, Sparkles, Brain } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { PrimaryButton } from "../ui/PrimaryButton";
import { useAppStore } from "../../store/useAppStore";

export interface ConceptDetailData {
  key: string;
  title: string;
  category: string;
  explanation: string;
  analogy: string;
  formula?: string;
  related_keys?: string[];
}

interface ConceptDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  concept?: ConceptDetailData | null;
}

export const ConceptDetailModal: React.FC<ConceptDetailModalProps> = ({
  isOpen,
  onClose,
  concept,
}) => {
  const learnedConcepts = useAppStore((s) => s.learnedConcepts);
  const toggleLearnedConcept = useAppStore((s) => s.toggleLearnedConcept);

  if (!concept) return null;

  const isLearned = learnedConcepts.has(concept.key);

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display font-semibold text-ink text-base">
                {concept.title}
              </h3>
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-dim text-accent font-semibold">
                {concept.category}
              </span>
            </div>
            <p className="text-[11px] text-ink-muted">Financial Literacy Bite</p>
          </div>
        </div>
      }
    >
      <div className="space-y-4 pt-1">
        {/* Core Explanation */}
        <div className="space-y-1.5 p-4 rounded-card bg-paper-2">
          <span className="text-xs font-display font-semibold text-accent flex items-center gap-1.5">
            <Brain className="w-3.5 h-3.5" aria-hidden="true" />
            Plain-English definition
          </span>
          <p className="text-xs sm:text-sm text-ink leading-relaxed font-normal">
            {concept.explanation}
          </p>
        </div>

        {/* Real-World Analogy */}
        <div className="space-y-1.5 p-4 rounded-card bg-warning-subtle">
          <span className="text-xs font-display font-semibold text-warning flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Everyday analogy
          </span>
          <p className="text-xs sm:text-sm text-ink leading-relaxed">
            {concept.analogy}
          </p>
        </div>

        {/* Formula / Quant Rule */}
        {concept.formula && (
          <div className="space-y-1.5 p-4 rounded-card bg-paper-2">
            <span className="text-xs font-medium text-ink-muted block">
              Mathematical and algorithmic formulation
            </span>
            <div className="p-2.5 rounded-input bg-paper-3 text-xs text-accent font-mono overflow-x-auto">
              <code>{concept.formula}</code>
            </div>
          </div>
        )}

        {/* Mark as Learned Toggle */}
        <div className="pt-2">
          <PrimaryButton
            fullWidth
            onClick={() => toggleLearnedConcept(concept.key)}
            icon={
              isLearned ? (
                <CheckCircle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Award className="w-4 h-4" aria-hidden="true" />
              )
            }
            className={
              isLearned
                ? "bg-profit hover:bg-profit text-accent-ink"
                : ""
            }
          >
            {isLearned ? "Marked as Learned ✓" : "Mark as Learned (+25 XP)"}
          </PrimaryButton>
        </div>
      </div>
    </ModalSheet>
  );
};
