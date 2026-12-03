import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NotificationDrawer } from "../../../src/frontend/components/modals/NotificationDrawer";
import type { SmartAlertsResponse } from "../../../src/frontend/api/types";
import { callsTo, mockApi, mockApiOffline } from "../support/mockApi";

const ALERTS: SmartAlertsResponse = {
  total: 2,
  unread_count: 1,
  alerts: [
    {
      id: "a1",
      type: "REGIME_TRANSITION",
      severity: "INFO",
      title: "Regime changed to Sideways",
      message: "The model moved to Sideways Consolidation.",
      timestamp: "2026-12-03T10:00:00+05:30",
      read: false,
    },
    {
      id: "a2",
      type: "PORTFOLIO_DRIFT",
      severity: "MEDIUM",
      title: "Allocation drift on IT",
      message: "IT weight is above target.",
      timestamp: "2026-12-03T09:00:00+05:30",
      read: true,
    },
  ],
};

describe("NotificationDrawer", () => {
  beforeEach(() => {
    mockApi({ "GET /api/alerts": ALERTS });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lists the alerts the server returned, and the web push prompt", async () => {
    render(<NotificationDrawer isOpen={true} onClose={() => {}} />);
    expect(screen.getByText("Smart Notifications")).toBeInTheDocument();
    expect(screen.getByText("Enable Web Push Alerts")).toBeInTheDocument();
    expect(await screen.findByText("Regime changed to Sideways")).toBeInTheDocument();
    expect(screen.getByText("Allocation drift on IT")).toBeInTheDocument();
  });

  it("shows no seeded alerts when the server is down, and recovers on retry", async () => {
    mockApiOffline();
    render(<NotificationDrawer isOpen={true} onClose={() => {}} />);
    expect(await screen.findByText("Can't reach the QuantNiti server")).toBeInTheDocument();
    expect(screen.queryByText(/Market Regime Active: Bull Market/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Volatility Alert: Midcap Index/)).not.toBeInTheDocument();

    mockApi({ "GET /api/alerts": ALERTS });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Regime changed to Sideways")).toBeInTheDocument();
  });

  it("keeps the loaded list and shows a small notice when a background refresh fails", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    render(<NotificationDrawer isOpen={true} onClose={() => {}} />);
    expect(await screen.findByText("Regime changed to Sideways")).toBeInTheDocument();

    mockApiOffline();
    await act(async () => {
      vi.advanceTimersByTime(45000);
    });

    expect(await screen.findByText(/could not refresh alerts/i)).toBeInTheDocument();
    expect(screen.getByText("Regime changed to Sideways")).toBeInTheDocument();
    expect(screen.queryByText("Can't reach the QuantNiti server")).not.toBeInTheDocument();
  });

  it("shows an empty state when there are no alerts", async () => {
    mockApi({ "GET /api/alerts": { alerts: [], total: 0, unread_count: 0 } });
    render(<NotificationDrawer isOpen={true} onClose={() => {}} />);
    expect(await screen.findByText("No alerts right now")).toBeInTheDocument();
  });

  it("filters notifications by category pill", async () => {
    render(<NotificationDrawer isOpen={true} onClose={() => {}} />);
    await screen.findByText("Regime changed to Sideways");

    fireEvent.click(screen.getByRole("button", { name: "Drift" }));
    expect(screen.getByText("Allocation drift on IT")).toBeInTheDocument();
    expect(screen.queryByText("Regime changed to Sideways")).not.toBeInTheDocument();
  });

  it("asks the server again every 45 seconds while open, and stops when closed", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const fetchMock = mockApi({ "GET /api/alerts": ALERTS });
    const { unmount } = render(<NotificationDrawer isOpen={true} onClose={() => {}} />);
    await waitFor(() => expect(callsTo(fetchMock, "GET /api/alerts")).toHaveLength(1));

    await act(async () => {
      vi.advanceTimersByTime(45000);
    });
    await waitFor(() => expect(callsTo(fetchMock, "GET /api/alerts")).toHaveLength(2));

    unmount();
    await act(async () => {
      vi.advanceTimersByTime(90000);
    });
    expect(callsTo(fetchMock, "GET /api/alerts")).toHaveLength(2);
  });

  it("Technicals and Risk show the backend's RSI, 52-week, factor and drawdown alerts", async () => {
    const alert = (id: string, type: SmartAlertsResponse["alerts"][number]["type"], title: string) => ({
      ...ALERTS.alerts[0],
      id,
      type,
      title,
    });
    mockApi({
      "GET /api/alerts": {
        total: 3,
        unread_count: 3,
        alerts: [
          alert("t1", "RSI_EXTREME", "RSI overbought on TCS"),
          alert("t2", "WEEK_52_HIGH", "INFY at a 52-week high"),
          alert("r1", "DRAWDOWN_BREACH", "Drawdown limit breached"),
        ],
      },
    });
    render(<NotificationDrawer isOpen={true} onClose={() => {}} />);
    await screen.findByText("RSI overbought on TCS");

    fireEvent.click(screen.getByRole("button", { name: "Technicals" }));
    expect(screen.getByText("RSI overbought on TCS")).toBeInTheDocument();
    expect(screen.getByText("INFY at a 52-week high")).toBeInTheDocument();
    expect(screen.queryByText("Drawdown limit breached")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Risk" }));
    expect(screen.getByText("Drawdown limit breached")).toBeInTheDocument();
    expect(screen.queryByText("RSI overbought on TCS")).not.toBeInTheDocument();
  });

  it("Mark read covers the alerts on screen, not ones that arrive later", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    let alerts = ALERTS;
    mockApi({ "GET /api/alerts": () => alerts });
    render(<NotificationDrawer isOpen={true} onClose={() => {}} />);
    await screen.findByText("Regime changed to Sideways");
    const unreadDot = (title: string) =>
      screen.getByText(title).closest("div.p-3\\.5")!.querySelector("span.bg-accent");

    expect(unreadDot("Regime changed to Sideways")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Mark read/i }));
    expect(unreadDot("Regime changed to Sideways")).toBeNull();

    alerts = {
      ...ALERTS,
      alerts: [{ ...ALERTS.alerts[0], id: "a3", title: "New drift alert", type: "PORTFOLIO_DRIFT" }, ...ALERTS.alerts],
    };
    await act(async () => {
      vi.advanceTimersByTime(45000);
    });
    await screen.findByText("New drift alert");
    expect(unreadDot("New drift alert")).not.toBeNull();
    expect(unreadDot("Regime changed to Sideways")).toBeNull();
  });
});
