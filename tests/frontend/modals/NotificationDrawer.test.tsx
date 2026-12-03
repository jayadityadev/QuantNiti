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
      type: "Regime",
      severity: "INFO",
      title: "Regime changed to Sideways",
      message: "The model moved to Sideways Consolidation.",
      timestamp: "2026-12-03T10:00:00+05:30",
      read: false,
    },
    {
      id: "a2",
      type: "Drift",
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
});
