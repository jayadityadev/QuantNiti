import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, ShieldAlert, AlertTriangle, Info, CheckCheck } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { AsyncState } from "../ui/AsyncState";
import { evaluateAlerts, getAlerts, markAlertRead, markAllAlertsRead } from "../../api/endpoints";
import { useAppStore } from "../../store/useAppStore";
import type { SmartAlertType } from "../../api/types";
import { useApi } from "../../hooks/useApi";
import { subscribeUserToPush } from "../../services/pwaService";
import { formatDateTime } from "../../utils/formatters";
import { IconTile } from "../ui";

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const POLL_INTERVAL_MS = 45000;

/** Each filter pill and the backend alert types it shows */
const CATEGORY_TYPES: Record<string, SmartAlertType[] | null> = {
  All: null,
  Regime: ["REGIME_TRANSITION"],
  Drift: ["PORTFOLIO_DRIFT"],
  Technicals: ["RSI_EXTREME", "WEEK_52_HIGH", "FACTOR_ANOMALY"],
  Risk: ["DRAWDOWN_BREACH"],
};
const CATEGORIES = Object.keys(CATEGORY_TYPES);

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeCategory, setActiveCategory] = useState("All");
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const userId = useAppStore((s) => s.user?.id);
  // Alerts belong to the account: read state is kept on the server. These ids are shown as read straight away,
  // before the server has answered, and dropped again if it refuses.
  const [acknowledgedIds, setAcknowledgedIds] = useState<ReadonlySet<string>>(new Set());
  const [readError, setReadError] = useState(false);
  const [pushState, setPushState] = useState<"idle" | "subscribed" | "failed">("idle");
  // A guest has no account and so no alert feed: nothing is requested for them
  const alerts = useApi(getAlerts, [isOpen, userId], { enabled: isOpen && isAuthenticated });
  const { refetch } = alerts;

  // Opening the list asks the server to check the triggers, so the list is current; a failure just leaves the list as it was
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    const controller = new AbortController();
    evaluateAlerts(controller.signal).then(
      (result) => {
        if (result.new_alerts_count > 0) refetch();
      },
      () => undefined
    );
    return () => controller.abort();
  }, [isOpen, isAuthenticated, userId]);

  // The previous user's read marks must not carry over to the next one
  useEffect(() => {
    setAcknowledgedIds(new Set());
  }, [userId]);

  const markRead = async (ids: string[], request: () => Promise<unknown>) => {
    setReadError(false);
    setAcknowledgedIds((prev) => new Set([...prev, ...ids]));
    try {
      await request();
      refetch();
    } catch {
      setAcknowledgedIds((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
      setReadError(true);
    }
  };

  // Poll while open, with clean teardown
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    const intervalId = setInterval(refetch, POLL_INTERVAL_MS);
    return () => clearInterval(intervalId);
  }, [isOpen, isAuthenticated, refetch]);

  const notifications = alerts.data?.alerts ?? [];
  const categoryTypes = CATEGORY_TYPES[activeCategory];
  const filtered = categoryTypes ? notifications.filter((item) => categoryTypes.includes(item.type)) : notifications;

  const handleSubscribePush = async () => {
    setPushState((await subscribeUserToPush()) ? "subscribed" : "failed");
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <IconTile>
            <Bell className="w-4 h-4" aria-hidden="true" />
          </IconTile>
          <div>
            <h3 className="font-display font-semibold text-ink text-base">Smart Notifications</h3>
            <p className="text-[11px] text-ink-muted">Quantitative Risk &amp; Regime Monitor</p>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Category Filters & Mark All Read */}
        <div className="flex items-center justify-between gap-2 border-b border-rule pb-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-display font-medium whitespace-nowrap active:scale-[0.985] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  activeCategory === cat
                    ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink"
                    : "bg-paper-2 text-ink-muted hover:text-ink border border-rule"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              markRead(
                notifications.filter((item) => !item.read).map((item) => item.id),
                markAllAlertsRead
              )
            }
            disabled={!isAuthenticated}
            className="text-xs disabled:opacity-50 disabled:cursor-not-allowed text-accent hover:text-accent-hover active:scale-[0.985] font-medium flex items-center gap-1 shrink-0 whitespace-nowrap rounded-input px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Mark read
          </button>
        </div>

        {/* Web Push Prompt Well (borderless inside ModalSheet) */}
        {isAuthenticated && pushState !== "subscribed" && (
          <div className="p-3.5 rounded-card bg-accent-dim flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-xs font-display font-semibold text-ink block">
                Enable Web Push Alerts
              </span>
              <p className="text-[11px] text-ink-2">
                Receive immediate push notifications on critical regime shifts.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSubscribePush}
              className="px-3.5 py-1.5 rounded-input bg-accent hover:bg-accent-hover active:scale-[0.985] text-accent-ink text-xs font-display font-medium shrink-0 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Enable
            </button>
          </div>
        )}
        {pushState === "failed" && (
          <p role="alert" className="text-xs text-loss">
            Could not turn on push alerts. Check that notifications are allowed for this site and the server is reachable.
          </p>
        )}

        {readError && (
          <p role="alert" className="text-xs text-loss">
            Could not mark alerts as read. Check your connection and try again.
          </p>
        )}

        {/* A failed background refresh keeps the list already loaded and says so here */}
        {alerts.data && alerts.error && (
          <p role="status" className="text-xs text-ink-muted">
            Could not refresh alerts. Showing the last list loaded.
          </p>
        )}

        {/* Notification List */}
        {!isAuthenticated ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-display font-semibold text-ink">Alerts belong to an account</p>
            <p className="text-xs text-ink-muted">Sign in to see regime, drift and risk alerts for your portfolios.</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate("/login");
              }}
              className="px-3.5 py-1.5 rounded-input bg-accent hover:bg-accent-hover text-accent-ink text-xs font-display font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Sign in
            </button>
          </div>
        ) : (
        <AsyncState
          loading={alerts.loading && !alerts.data}
          error={alerts.data ? null : alerts.error}
          onRetry={alerts.refetch}
          isEmpty={notifications.length === 0}
          emptyTitle="No alerts right now"
          emptyMessage="Regime shifts, drift and risk alerts show up here."
          compact
        >
          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-muted">
                No notifications in this category.
              </div>
            ) : (
              filtered.map((item) => {
                const isCrit = item.severity === "CRITICAL" || item.severity === "HIGH";
                const isWarn = item.severity === "MEDIUM";
                const isRead = item.read || acknowledgedIds.has(item.id);

                return (
                  <div
                    key={item.id}
                    onClick={isRead ? undefined : () => markRead([item.id], () => markAlertRead(item.id))}
                    onKeyDown={
                      isRead
                        ? undefined
                        : (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              markRead([item.id], () => markAlertRead(item.id));
                            }
                          }
                    }
                    role={isRead ? undefined : "button"}
                    tabIndex={isRead ? undefined : 0}
                    aria-label={isRead ? undefined : `Mark read: ${item.title}`}
                    className={`p-3.5 rounded-input transition-colors duration-150 ${!isRead ? "cursor-pointer" : ""} ${
                      !isRead
                        ? "bg-paper-2"
                        : "bg-paper/60 dark:bg-paper/40 text-ink-muted"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-input flex items-center justify-center shrink-0 ${
                            isCrit
                              ? "bg-loss-dim text-loss"
                              : isWarn
                              ? "bg-warning-subtle text-warning"
                              : "bg-profit-dim text-profit"
                          }`}
                        >
                          {isCrit ? (
                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : isWarn ? (
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Info className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </span>

                        <h4
                          className={`text-xs font-display font-semibold truncate ${
                            !isRead ? "text-ink" : "text-ink-muted"
                          }`}
                        >
                          {item.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isRead && (
                          <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
                        )}
                        <span className="text-[10px] text-ink-muted">{formatDateTime(item.timestamp)}</span>
                      </div>
                    </div>

                    <p className="text-xs text-ink-2 mt-2 pl-8 leading-relaxed">{item.message}</p>
                  </div>
                );
              })
            )}
          </div>
        </AsyncState>
        )}
      </div>
    </ModalSheet>
  );
};
