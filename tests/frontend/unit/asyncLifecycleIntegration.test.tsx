import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../src/frontend/App";
import { useAppStore } from "../../../src/frontend/store/useAppStore";
import { mockApi } from "../support/mockApi";
import { REGIME } from "../support/fixtures";

describe("Async lifecycle", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("quantniti_onboarded", "true");
    useAppStore.setState({ isOnboarded: true });
    window.location.hash = "";
  });

  it("cancels a page's in-flight request when the reader leaves that page", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "GET /api/regime/current": REGIME,
      "GET /api/explore/stocks": () => new Promise(() => {}),
    });
    render(<App />);
    // Home's Top Picks also asks for /explore/stocks: only a request made after Explore opens is Explore's
    const exploreTab = await screen.findByRole("tab", { name: /explore/i });
    await waitFor(() => findCall(fetchMock, "/api/explore/stocks", 0));
    const callsBeforeExplore = fetchMock.mock.calls.length;

    await user.click(exploreTab);
    const stocksCall = await waitFor(() => findCall(fetchMock, "/api/explore/stocks", callsBeforeExplore));
    const signal = (stocksCall[1] as RequestInit).signal as AbortSignal;
    expect(signal.aborted).toBe(false);

    await user.click(screen.getByRole("tab", { name: /grow/i }));
    await waitFor(() => expect(signal.aborted).toBe(true));
  });
});

function findCall(fetchMock: ReturnType<typeof mockApi>, path: string, fromIndex: number) {
  const call = fetchMock.mock.calls.slice(fromIndex).find(([input]) => String(input).includes(path));
  if (!call) throw new Error(`no request to ${path} yet`);
  return call;
}
