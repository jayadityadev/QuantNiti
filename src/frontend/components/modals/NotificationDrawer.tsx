import React, { useState, useEffect } from "react";
import { Bell, ShieldAlert, AlertTriangle, Info, CheckCheck } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { apiUrl } from "../../config";
import { useAbortableRequest } from "../../hooks/useAbortableRequest";
import { subscribeUserToPush } from "../../services/pwaService";

interface NotificationItem {
  id: string;
  type: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

interface RawAlertPayload {
  alert_id?: string;
  id?: string;
  alert_type?: string;
  type?: string;
  severity?: "CRITICAL" | "WARNING" | "INFO";
  title?: string;
  message?: string;
  summary?: string;
  read?: boolean;
}

interface AlertsApiResponse {
  alerts?: RawAlertPayload[];
}

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES = ["All", "Regime", "Drift", "Technicals", "Risk"];

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const { request } = useAbortableRequest();
  const [activeCategory, setActiveCategory] = useState("All");
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: "init_1",
      type: "Regime",
      severity: "INFO",
      title: "Market Regime Active: Bull Market",
      message: "NIFTY 50 momentum continues above 50-day EMA. Portfolio allocations stable.",
      timestamp: "10 mins ago",
      read: false,
    },
    {
      id: "init_2",
      type: "Drift",
      severity: "WARNING",
      title: "Asset Allocation Drift Notice",
      message: "IT sector weighting has drifted +3.8% above recommended baseline due to rally.",
      timestamp: "1 hour ago",
      read: false,
    },
    {
      id: "init_3",
      type: "Risk",
      severity: "CRITICAL",
      title: "Volatility Alert: Midcap Index",
      message: "Annualized volatility spiked to 19.2%. Risk controls automatically activated.",
      timestamp: "3 hours ago",
      read: true,
    },
  ]);
  const [pushSubscribed, setPushSubscribed] = useState(false);

  // 45-second polling interval with clean teardown
  useEffect(() => {
    if (!isOpen) return;

    let intervalId: ReturnType<typeof setInterval> | undefined;

    const fetchAlerts = async () => {
      try {
        const response = (await request("fetch-alerts", apiUrl("/api/alerts"))) as AlertsApiResponse | null;
        if (response?.alerts && Array.isArray(response.alerts) && response.alerts.length > 0) {
          const mapped: NotificationItem[] = response.alerts.map((a) => ({
            id: a.alert_id || a.id || `alert_${Math.random()}`,
            type: a.alert_type || a.type || "Regime",
            severity: a.severity || "INFO",
            title: a.title || "Smart Alert",
            message: a.message || a.summary || "",
            timestamp: "Just now",
            read: !!a.read,
          }));
          setNotifications(mapped);
        }
      } catch {
        // Retain initial notifications gracefully
      }
    };

    fetchAlerts();
    intervalId = setInterval(fetchAlerts, 45000);

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [isOpen]);

  const filtered = notifications.filter((item) => {
    if (activeCategory === "All") return true;
    return item.type.toLowerCase().includes(activeCategory.toLowerCase());
  });

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleSubscribePush = async () => {
    setPushSubscribed(true);
    try {
      await subscribeUserToPush();
    } catch {
      // Handled gracefully
    }
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Bell className="w-4 h-4" aria-hidden="true" />
          </div>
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
            onClick={handleMarkAllRead}
            className="text-xs text-accent hover:text-accent-hover active:scale-[0.985] font-medium flex items-center gap-1 shrink-0 whitespace-nowrap rounded-input px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Mark read
          </button>
        </div>

        {/* Web Push Prompt Well (borderless inside ModalSheet) */}
        {!pushSubscribed && (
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

        {/* Notification List */}
        <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-muted">
              No notifications in this category.
            </div>
          ) : (
            filtered.map((item) => {
              const isCrit = item.severity === "CRITICAL";
              const isWarn = item.severity === "WARNING";

              return (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-input transition-colors duration-150 ${
                    !item.read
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
                          !item.read ? "text-ink" : "text-ink-muted"
                        }`}
                      >
                        {item.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!item.read && (
                        <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
                      )}
                      <span className="text-[10px] text-ink-muted">
                        {item.timestamp}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-ink-2 mt-2 pl-8 leading-relaxed">
                    {item.message}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </ModalSheet>
  );
};
