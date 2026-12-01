import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Catches render-time errors from the routed app so one malformed API field
 * cannot unmount the whole React root into a blank screen.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Unhandled UI error", error, info.componentStack);
  }

  private handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div
          role="alert"
          className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 bg-paper text-ink text-center"
        >
          <div className="w-12 h-12 rounded-card bg-loss-dim border border-loss/25 flex items-center justify-center text-loss">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <h1 className="text-lg font-display font-semibold tracking-tight text-ink">
              Something went wrong
            </h1>
            <p className="text-sm text-ink-muted">
              This screen hit an unexpected error. Reload to continue; your saved data stays on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[40px] rounded-input font-display font-medium text-sm whitespace-nowrap text-accent-ink bg-accent hover:bg-accent-hover shadow-card transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reload app</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
