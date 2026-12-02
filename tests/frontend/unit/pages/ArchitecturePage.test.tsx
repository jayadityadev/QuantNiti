import React from "react";
import { describe, it, expect, vi, beforeAll } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ArchitecturePage } from "../../../../src/frontend/pages/ArchitecturePage";

class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const scrollIntoView = vi.fn();

beforeAll(() => {
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IntersectionObserverStub;
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;
  Element.prototype.scrollIntoView = scrollIntoView;
  window.scrollTo = vi.fn();
});

const setup = () =>
  render(
    <MemoryRouter>
      <ArchitecturePage />
    </MemoryRouter>
  );

describe("ArchitecturePage (story)", () => {
  it("renders one h1, five chapter headings and the receipt in order", () => {
    setup();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const h2 = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(h2).toEqual([
      "Data & Safety Foundation",
      "Market Weather",
      "Return Ranges",
      "Smart Diversification",
      "Costs & Guardrails",
      "Your receipt",
      "The evidence",
    ]);
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("hides the chapter rail over the opening and shows it once a chapter is active", async () => {
    const user = userEvent.setup();
    setup();
    expect(screen.queryByRole("navigation", { name: "Story chapters" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Story chapters, compact" })).toBeNull();
    await user.click(screen.getByRole("button", { name: /follow one recommendation/i }));
    const nav = await screen.findByRole("navigation", { name: "Story chapters" });
    expect(within(nav).getByRole("button", { name: /Stage 0/ })).toHaveAttribute("aria-current", "location");
  });

  it("jumps to a chapter from the chapter nav and marks it current", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button", { name: /follow one recommendation/i }));
    const nav = await screen.findByRole("navigation", { name: "Story chapters" });
    const btn = within(nav).getByRole("button", { name: /Stage 3/ });
    await user.click(btn);
    expect(scrollIntoView).toHaveBeenCalled();
    expect(btn).toHaveAttribute("aria-current", "location");
    expect(within(nav).getByRole("button", { name: /Stage 1/ })).not.toHaveAttribute("aria-current");
  });

  it("regime switch shows the typical duration of the chosen phase", async () => {
    const user = userEvent.setup();
    setup();
    const group = screen.getByRole("group", { name: "Market regime" });
    const bear = within(group).getByRole("button", { name: /^Bear/ });
    expect(within(group).getByRole("button", { name: /^Bull/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(bear);
    expect(bear).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("typical Bear phase")).toBeInTheDocument();
    expect(screen.getAllByText("32.8d").length).toBeGreaterThan(0);
  });

  it("toggles between one guess and a range", async () => {
    const user = userEvent.setup();
    setup();
    expect(screen.getByRole("button", { name: "A range" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "One guess" }));
    expect(screen.getByRole("button", { name: "One guess" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "A range" })).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps engineering detail behind For the engineers", async () => {
    const user = userEvent.setup();
    setup();
    const toggle = screen.getAllByRole("button", { name: /for the engineers/i })[0];
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText(/_load_real_stale_cache/)).not.toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(screen.getByText(/_load_real_stale_cache/)).toBeVisible());
  });

  it("keeps the key figures and the receipt", () => {
    setup();
    for (const f of ["61", "₹10 Cr", "0.15%", "52.9d", "73.2d", "16", "22%", "1.764", "0.61%", "16.4 bps", "15.0 bps", "3 tiers", "820"]) {
      expect(screen.getAllByText(f).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText("79% to 81%").length).toBeGreaterThan(0);
    const receipt = screen.getByRole("heading", { name: "Your receipt" }).closest("section")!;
    expect(within(receipt).getAllByRole("listitem")).toHaveLength(5);
    expect(within(receipt).getByText("5 of 5")).toBeInTheDocument();
    for (const f of ["54.88%", "59.02%", "63.90%", "79.39%", "81.34%", "79.27%", "70.6%", "29.4%", "46.3%", "48.0%", "5.7%", "1,235"]) {
      expect(screen.getAllByText(f).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText("80% target")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Build Portfolio" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Explore Live Signals/ })).toBeInTheDocument();
  });
});
