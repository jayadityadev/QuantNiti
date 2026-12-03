import React from "react";
import { X } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";

/** One line shown on the landing page when the visitor was signed out without asking (their session ended). */
export const AuthNotice: React.FC = () => {
  const notice = useAppStore((s) => s.authNotice);
  const clear = useAppStore((s) => s.clearAuthNotice);
  if (!notice) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-3 bg-paper-2 px-4 py-2.5 text-sm text-ink">
      <span>{notice}</span>
      <button
        type="button"
        onClick={clear}
        aria-label="Dismiss"
        className="rounded-input p-1 text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};
