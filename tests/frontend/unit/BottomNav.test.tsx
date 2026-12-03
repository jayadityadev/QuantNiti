import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { BottomNav } from "../../../src/frontend/components/layout/BottomNav";

const Where = () => <span data-testid="where">{useLocation().pathname}</span>;

function renderBottomNav(path = "/home") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
      <Where />
    </MemoryRouter>
  );
}

describe("BottomNav Component Seam", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders 4 tab buttons: Home, Explore, Grow, Portfolio with accessible labels", () => {
    renderBottomNav("/home");

    expect(screen.getByRole("tab", { name: /home/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /explore/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /grow/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /portfolio/i })).toBeInTheDocument();
  });

  it("highlights the tab the URL belongs to with aria-selected true and renders the active pill indicator", () => {
    renderBottomNav("/grow");

    expect(screen.getByRole("tab", { name: /grow/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /home/i })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByTestId("active-tab-indicator")).toBeInTheDocument();
  });

  it("navigates to the tab's page, and the highlight follows the URL", async () => {
    const user = userEvent.setup();
    renderBottomNav("/home");

    await user.click(screen.getByRole("tab", { name: /portfolio/i }));

    expect(screen.getByTestId("where")).toHaveTextContent("/portfolio");
    expect(screen.getByRole("tab", { name: /portfolio/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /home/i })).toHaveAttribute("aria-selected", "false");
  });

  it("triggers haptic feedback via navigator.vibrate(12) on tab click when supported", async () => {
    const user = userEvent.setup();
    const vibrateMock = vi.fn();
    Object.defineProperty(navigator, "vibrate", {
      value: vibrateMock,
      writable: true,
      configurable: true,
    });

    renderBottomNav("/home");
    await user.click(screen.getByRole("tab", { name: /explore/i }));

    expect(vibrateMock).toHaveBeenCalledWith(12);
  });
});
