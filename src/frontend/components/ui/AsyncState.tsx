import React from "react";
import { AlertCircle, Inbox, Loader2, WifiOff } from "lucide-react";
import { ApiError } from "../../api/client";
import { GhostButton } from "./GhostButton";

export interface AsyncStateProps {
  loading: boolean;
  error: ApiError | null;
  /** True when the request succeeded but there is nothing to show */
  isEmpty?: boolean;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyMessage?: string;
  /** Shown while loading instead of the default spinner line */
  skeleton?: React.ReactNode;
  /** Tighter padding for use inside a card */
  compact?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/**
 * The one place that decides what a request in flight, a failed request or an empty answer looks like,
 * so no screen fills a gap with an invented value. Renders `children` only when there is data to show.
 */
export const AsyncState: React.FC<AsyncStateProps> = ({
  loading,
  error,
  isEmpty = false,
  onRetry,
  emptyTitle = "Nothing here yet",
  emptyMessage,
  skeleton,
  compact = false,
  className = "",
  children,
}) => {
  const frame = `flex flex-col items-center justify-center text-center gap-2 ${compact ? "py-6 px-4" : "py-10 px-6"} ${className}`;

  if (error) {
    const offline = error.kind === "unreachable";
    const Icon = offline ? WifiOff : AlertCircle;
    return (
      <div role="alert" data-testid={offline ? "async-offline" : "async-error"} className={frame}>
        <div className="w-9 h-9 rounded-input bg-warning-subtle text-warning flex items-center justify-center">
          <Icon className="w-4 h-4" aria-hidden="true" />
        </div>
        <p className="font-display text-sm font-semibold text-ink">
          {offline ? "Can't reach the QuantNiti server" : "Something went wrong"}
        </p>
        <p className="font-body text-xs text-ink-muted max-w-sm leading-relaxed">
          {offline ? "Live data is unavailable right now. Check that the backend is running, then try again." : error.message}
        </p>
        {onRetry && <GhostButton onClick={onRetry}>Try again</GhostButton>}
      </div>
    );
  }

  if (loading) {
    return (
      skeleton ?? (
        <div role="status" aria-busy="true" data-testid="async-loading" className={frame}>
          <Loader2 className="w-4 h-4 text-accent motion-safe:animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <p className="font-body text-xs text-ink-muted">Loading…</p>
        </div>
      )
    );
  }

  if (isEmpty) {
    return (
      <div role="status" data-testid="async-empty" className={frame}>
        <div className="w-9 h-9 rounded-input bg-paper-2 text-ink-muted flex items-center justify-center">
          <Inbox className="w-4 h-4" aria-hidden="true" />
        </div>
        <p className="font-display text-sm font-semibold text-ink">{emptyTitle}</p>
        {emptyMessage && <p className="font-body text-xs text-ink-muted max-w-sm leading-relaxed">{emptyMessage}</p>}
      </div>
    );
  }

  return <>{children}</>;
};
