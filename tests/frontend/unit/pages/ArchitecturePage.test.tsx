import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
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
(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IntersectionObserverStub;

const setup = () =>
  render(
    <MemoryRouter>
      <ArchitecturePage />
    </MemoryRouter>
  );

describe("ArchitecturePage", () => {
  it("renders five stage tabs with the first selected and its panel visible", () => {
    setup();
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(5);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[0].id);
    expect(screen.getByText("Why it protects you")).toBeInTheDocument();
  });

  it("selects a stage on click and shows its numbers", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getAllByRole("tab")[4]);
    expect(screen.getAllByRole("tab")[4]).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("16.4 bps")).toBeInTheDocument();
    expect(screen.getByText(/^Step/)).toHaveTextContent("Step 5 of 5");
  });

  it("moves between stages with arrow keys and wraps", async () => {
    const user = userEvent.setup();
    setup();
    screen.getAllByRole("tab")[0].focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getAllByRole("tab")[1]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getAllByRole("tab")[4]).toHaveAttribute("aria-selected", "true");
  });

  it("keeps technical names behind an Under the hood disclosure", async () => {
    const user = userEvent.setup();
    setup();
    const toggle = screen.getByRole("button", { name: /under the hood/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText(/_load_real_stale_cache/)).not.toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/_load_real_stale_cache/)).toBeVisible();
  });

  it("disables Previous on the first stage and advances with Next", async () => {
    const user = userEvent.setup();
    setup();
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /next stage/i }));
    expect(screen.getAllByRole("tab")[1]).toHaveAttribute("aria-selected", "true");
  });
});
