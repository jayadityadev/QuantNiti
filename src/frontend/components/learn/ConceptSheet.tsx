import React from "react";
import { CheckCircle, Lightbulb, Video, Tag } from "lucide-react";
import { ModalSheet, PrimaryButton } from "../ui";
import { useAppStore } from "../../store/useAppStore";
import type { LiteracyCard, VideoFacadeMetadata } from "../../api/types";

export interface ConceptSheetProps {
  concept: LiteracyCard | null;
  onClose: () => void;
  onPlayVideo: (video: VideoFacadeMetadata) => void;
}

/** A literacy card opened in full: explanation, analogy, optional video and the learned toggle. */
export const ConceptSheet: React.FC<ConceptSheetProps> = ({ concept, onClose, onPlayVideo }) => {
  const learned = useAppStore((state) => (concept ? state.learnedConcepts.has(concept.key) : false));
  const toggleLearnedConcept = useAppStore((state) => state.toggleLearnedConcept);

  return (
    <ModalSheet
      isOpen={Boolean(concept)}
      onClose={onClose}
      title={concept?.title ?? "Concept Details"}
    >
      {concept && (
        <div className="flex flex-col gap-4 py-1">
          {/* Badges */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-input bg-accent-dim text-accent capitalize">
                {concept.category}
              </span>
            </div>
            {learned && (
              <span className="text-xs text-profit font-medium inline-flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" /> Mastered
              </span>
            )}
          </div>

          {/* Core Explanation */}
          <div className="p-3.5 rounded-input bg-paper-2">
            <span className="text-xs font-medium text-accent mb-1 block">
              Quantitative concept
            </span>
            <p className="text-sm text-ink leading-relaxed">
              {concept.explanation}
            </p>
          </div>

          {/* Everyday Analogy */}
          {concept.analogy && (
            <div className="p-3.5 rounded-input bg-warning-subtle text-ink">
              <div className="flex items-center gap-1.5 font-display font-semibold text-xs text-warning mb-1">
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>Everyday relatable analogy</span>
              </div>
              <p className="text-xs text-ink-2 leading-relaxed">
                “{concept.analogy}”
              </p>
            </div>
          )}

          {/* Attached Video Button if present */}
          {concept.video && (
            <div className="p-3.5 rounded-input bg-accent-dim flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-input bg-accent text-accent-ink flex items-center justify-center shrink-0">
                  <Video className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h5 className="font-display text-xs font-semibold text-ink truncate">
                    {concept.video.video_title}
                  </h5>
                  <span className="text-xs text-ink-muted">
                    <span className="font-mono font-tabular num">
                      {concept.video.video_duration}
                    </span>{" "}
                    duration
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => concept.video && onPlayVideo(concept.video)}
                className="px-3 py-1.5 min-h-[34px] rounded-input bg-accent text-accent-ink text-xs font-medium hover:bg-accent-hover active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors transition-transform duration-150 motion-reduce:transition-none shrink-0"
              >
                Play Video
              </button>
            </div>
          )}

          {/* Related concepts */}
          {Array.isArray(concept.related_keys) && concept.related_keys.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink-muted inline-flex items-center gap-1">
                <Tag className="w-3 h-3" /> Related concepts
              </span>
              <div className="flex flex-wrap gap-1.5">
                {concept.related_keys.map((k) => (
                  <span
                    key={k}
                    className="px-2.5 py-0.5 rounded-input bg-paper-2 text-xs text-ink-2"
                  >
                    #{k}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 flex gap-2">
            <PrimaryButton
              fullWidth
              onClick={() => {
                toggleLearnedConcept(concept.key);
                onClose();
              }}
            >
              {learned
                ? "Mark as Incomplete"
                : "Mark as Learned"}
            </PrimaryButton>
          </div>
        </div>
      )}
    </ModalSheet>
  );
};
