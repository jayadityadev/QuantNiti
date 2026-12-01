import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { slideUpVariants } from "./transitions";

export interface ModalSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  showCloseButton?: boolean;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  isOpen,
  onClose,
  title,
  children,
  className = "",
  showCloseButton = true,
}) => {
  useEffect(() => {
    if (isOpen) {
      const originalStyle = window.getComputedStyle(document.body).overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalStyle;
      };
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          {/* Scrim Backdrop */}
          <motion.div
            data-testid="modal-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            style={{ backgroundColor: "var(--color-scrim)" }}
            className="fixed inset-0"
          />

          {/* Sheet Container */}
          <motion.div
            role="dialog"
            aria-modal="true"
            variants={slideUpVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className={`relative z-10 w-full max-w-[560px] max-h-[85vh] overflow-y-auto rounded-t-card sm:rounded-card bg-[var(--bg-card)] border border-rule-strong p-6 flex flex-col gap-4 ${className}`}
          >
            {/* Drag handle bar (mobile) */}
            <div className="w-full flex justify-center pb-1 sm:hidden">
              <div
                data-testid="modal-sheet-handle"
                className="w-10 h-1.5 rounded-full bg-rule-strong"
              />
            </div>

            {/* Header */}
            {(title || showCloseButton) && (
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-rule">
                {typeof title === "string" ? (
                  <h3 className="font-display font-semibold text-lg text-ink">
                    {title}
                  </h3>
                ) : (
                  <div>{title}</div>
                )}

                {showCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="p-2 rounded-input hover:bg-paper-2 text-ink-muted hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* Content */}
            <div className="flex-1">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
