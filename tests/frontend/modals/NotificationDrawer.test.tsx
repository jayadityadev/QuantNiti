import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NotificationDrawer } from "../../../src/frontend/components/modals/NotificationDrawer";
import type { SmartAlertsResponse } from "../../../src/frontend/api/types";
import { apiError, callsTo, mockApi, mockApiOffline } from "../support/mockApi";
import { signInAs, signedOutGuest, USER_B } from "../support/auth";
import { useAppStore } from "../../../src/frontend/store/useAppStore";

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

const EVALUATED = { evaluated_at: "2026-12-03T10:00:00+05:30", new_alerts_count: 0, alerts: [] };

const Drawer = ({ isOpen = true }: { isOpen?: boolean }) => (
  <MemoryRouter>
    <NotificationDrawer isOpen={isOpen} onClose={() => {}} />
  </MemoryRouter>
);

describe("NotificationDrawer", () => {
  beforeEach(() => {
    signInAs();
    mockApi({ "GET /api/alerts": ALERTS, "POST /api/alerts/evaluate": EVALUATED });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lists the alerts the server returned, and the web push prompt", async () => {
    render(<Drawer />);
    expect(screen.getByText("Smart Notifications")).toBeInTheDocument();
    expect(screen.getByText("Enable Web Push Alerts")).toBeInTheDocument();
    expect(await screen.findByText("Regime changed to Sideways")).toBeInTheDocument();
    expect(screen.getByText("Allocation drift on IT")).toBeInTheDocument();
  });

  it("shows no seeded alerts when the server is down, and recovers on retry", async () => {
    mockApiOffline();
    render(<Drawer />);
    expect(await screen.findByText("Can't reach the QuantNiti server")).toBeInTheDocument();
    expect(screen.queryByText(/Market Regime Active: Bull Market/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Volatility Alert: Midcap Index/)).not.toBeInTheDocument();

    mockApi({ "GET /api/alerts": ALERTS, "POST /api/alerts/evaluate": EVALUATED });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Regime changed to Sideways")).toBeInTheDocument();
  });

  it("keeps the loaded list and shows a small notice when a background refresh fails", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    render(<Drawer />);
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
    mockApi({ "GET /api/alerts": { alerts: [], total: 0, unread_count: 0 }, "POST /api/alerts/evaluate": EVALUATED });
    render(<Drawer />);
    expect(await screen.findByText("No alerts right now")).toBeInTheDocument();
  });

  it("filters notifications by category pill", async () => {
    render(<Drawer />);
    await screen.findByText("Regime changed to Sideways");

    fireEvent.click(screen.getByRole("button", { name: "Drift" }));
    expect(screen.getByText("Allocation drift on IT")).toBeInTheDocument();
    expect(screen.queryByText("Regime changed to Sideways")).not.toBeInTheDocument();
  });

  it("asks the server again every 45 seconds while open, and stops when closed", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const fetchMock = mockApi({ "GET /api/alerts": ALERTS, "POST /api/alerts/evaluate": EVALUATED });
    const { unmount } = render(<Drawer />);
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
      "POST /api/alerts/evaluate": EVALUATED,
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
    render(<Drawer />);
    await screen.findByText("RSI overbought on TCS");

    fireEvent.click(screen.getByRole("button", { name: "Technicals" }));
    expect(screen.getByText("RSI overbought on TCS")).toBeInTheDocument();
    expect(screen.getByText("INFY at a 52-week high")).toBeInTheDocument();
    expect(screen.queryByText("Drawdown limit breached")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Risk" }));
    expect(screen.getByText("Drawdown limit breached")).toBeInTheDocument();
    expect(screen.queryByText("RSI overbought on TCS")).not.toBeInTheDocument();
  });

  it("Mark read marks the alerts on screen as read on the server, not ones that arrive later", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    let alerts = ALERTS;
    const fetchMock = mockApi({
      "GET /api/alerts": () => alerts,
      "POST /api/alerts/evaluate": EVALUATED,
      "POST /api/alerts/mark-all-read": () => {
        alerts = { ...alerts, unread_count: 0, alerts: alerts.alerts.map((a) => ({ ...a, read: true })) };
        return { status: "ok", updated: 1 };
      },
    });
    render(<Drawer />);
    await screen.findByText("Regime changed to Sideways");
    const unreadDot = (title: string) =>
      screen.getByText(title).closest("div.p-3\\.5")!.querySelector("span.bg-accent");

    expect(unreadDot("Regime changed to Sideways")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Mark read$/i }));
    expect(unreadDot("Regime changed to Sideways")).toBeNull();
    await waitFor(() => expect(callsTo(fetchMock, "POST /api/alerts/mark-all-read")).toHaveLength(1));

    alerts = {
      ...ALERTS,
      alerts: [{ ...ALERTS.alerts[0], id: "a3", title: "New drift alert", type: "PORTFOLIO_DRIFT" }, ...alerts.alerts],
    };
    await act(async () => {
      vi.advanceTimersByTime(45000);
    });
    await screen.findByText("New drift alert");
    expect(unreadDot("New drift alert")).not.toBeNull();
    expect(unreadDot("Regime changed to Sideways")).toBeNull();
  });

  it("tapping one unread alert marks just that alert read on the server", async () => {
    const fetchMock = mockApi({
      "GET /api/alerts": ALERTS,
      "POST /api/alerts/evaluate": EVALUATED,
      "PATCH /api/alerts/a1/read": { status: "ok", alert_id: "a1", read: true },
    });
    render(<Drawer />);
    fireEvent.click(await screen.findByRole("button", { name: /Mark read: Regime changed to Sideways/ }));
    await waitFor(() => expect(callsTo(fetchMock, "PATCH /api/alerts/a1/read")).toHaveLength(1));
    expect(callsTo(fetchMock, "PATCH /api/alerts/a2/read")).toHaveLength(0);
  });

  it("puts the alert back to unread and says so when the server refuses", async () => {
    mockApi({
      "GET /api/alerts": ALERTS,
      "POST /api/alerts/evaluate": EVALUATED,
      "POST /api/alerts/mark-all-read": apiError(500, "Nope"),
    });
    render(<Drawer />);
    await screen.findByText("Regime changed to Sideways");
    fireEvent.click(screen.getByRole("button", { name: /^Mark read$/i }));
    expect(await screen.findByText(/Could not mark alerts as read/i)).toBeInTheDocument();
    expect(
      screen.getByText("Regime changed to Sideways").closest("div.p-3\\.5")!.querySelector("span.bg-accent")
    ).not.toBeNull();
  });

  it("asks the server to check the triggers on opening, and reloads when it found new alerts", async () => {
    const fetchMock = mockApi({
      "GET /api/alerts": ALERTS,
      "POST /api/alerts/evaluate": { ...EVALUATED, new_alerts_count: 1 },
    });
    render(<Drawer />);
    await waitFor(() => expect(callsTo(fetchMock, "POST /api/alerts/evaluate")).toHaveLength(1));
    await waitFor(() => expect(callsTo(fetchMock, "GET /api/alerts").length).toBeGreaterThanOrEqual(2));
  });

  it("a guest is asked to sign in and no alert endpoint is called", async () => {
    signedOutGuest();
    const fetchMock = mockApi({ "GET /api/alerts": ALERTS });
    render(<Drawer />);
    expect(await screen.findByText(/Alerts belong to an account/i)).toBeInTheDocument();
    expect(screen.queryByText("Enable Web Push Alerts")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("the next user on the same screen does not inherit the previous user's read marks", async () => {
    mockApi({ "GET /api/alerts": ALERTS, "POST /api/alerts/evaluate": EVALUATED, "POST /api/alerts/mark-all-read": { status: "ok", updated: 1 } });
    render(<Drawer />);
    await screen.findByText("Regime changed to Sideways");
    fireEvent.click(screen.getByRole("button", { name: /^Mark read$/i }));
    act(() => {
      signInAs(USER_B);
    });
    await screen.findByText("Regime changed to Sideways");
    expect(useAppStore.getState().user?.id).toBe("user-b");
    expect(
      screen.getByText("Regime changed to Sideways").closest("div.p-3\\.5")!.querySelector("span.bg-accent")
    ).not.toBeNull();
  });
});
