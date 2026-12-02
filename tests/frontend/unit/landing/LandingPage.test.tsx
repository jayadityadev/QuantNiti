import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../../src/frontend/App";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";
import { loadDraft } from "../../../../src/frontend/components/onboarding/onboardingDraft";

class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
const scrollIntoView = vi.fn();

beforeAll(() => {
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = ObserverStub;
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ObserverStub;
  Element.prototype.scrollIntoView = scrollIntoView;
  window.scrollTo = vi.fn();
});

const user = () => userEvent.setup();
const hrefOf = (el: HTMLElement) => el.getAttribute("href");

describe("landing page", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useAppStore.getState().logout();
    window.location.hash = "";
  });

  it("renders every section in order", () => {
    render(<App />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const h2 = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(h2).toEqual([
      "Three ways to invest in India. None of them shows its work.",
      "Data & Safety Foundation",
      "Market Weather",
      "Return Ranges",
      "Smart Diversification",
      "Costs & Guardrails",
      "Your receipt",
      "The evidence",
      "Six parts, one way of working",
      "What the percentages mean in rupees",
      "How do you react when stocks fall?",
      "Questions people ask",
      "Follow your first recommendation.",
    ]);
  });

  it("sends every Get started to sign up and Log in to log in", () => {
    render(<App />);
    const started = screen.getAllByRole("link", { name: "Get started" });
    expect(started.length).toBeGreaterThanOrEqual(4); // top bar, hero, receipt, final band, footer
    started.forEach((a) => expect(hrefOf(a)).toBe("#/signup"));
    screen.getAllByRole("link", { name: "Log in" }).forEach((a) => expect(hrefOf(a)).toBe("#/login"));
    screen.getAllByRole("link", { name: "Explore without an account" }).forEach((a) => expect(hrefOf(a)).toBe("#/onboarding"));
  });

  it("scrolls to the story from See how it works and from the top bar", async () => {
    const u = user();
    render(<App />);
    await u.click(screen.getByRole("button", { name: "See how it works" }));
    expect(scrollIntoView).toHaveBeenCalled();
    scrollIntoView.mockClear();
    const nav = screen.getByRole("navigation", { name: "Sections" });
    await u.click(within(nav).getByRole("button", { name: "FAQ" }));
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it("shows no market figures that are not in the docs", () => {
    render(<App />);
    expect(screen.queryByText(/NIFTY/i)).not.toBeInTheDocument();
  });

  it("cost slider converts the documented percentages into rupees", async () => {
    render(<App />);
    const slider = screen.getByLabelText("Amount invested") as HTMLInputElement;
    expect(screen.getByText("₹2,500")).toBeInTheDocument(); // 2.5% of 1,00,000
    expect(screen.getByText("₹150")).toBeInTheDocument(); // 0.15% of 1,00,000
    const { fireEvent } = await import("@testing-library/react");
    fireEvent.change(slider, { target: { value: "500000" } });
    expect(screen.getByText("₹12,500")).toBeInTheDocument();
    expect(screen.getByText("₹750")).toBeInTheDocument();
  });

  it("profile teaser keeps the answer for onboarding", async () => {
    const u = user();
    render(<App />);
    await u.click(screen.getByRole("button", { name: /Buy the dip aggressively/ }));
    expect(screen.getByText(/That answer leans/)).toHaveTextContent("Aggressive");
    await u.click(screen.getByRole("button", { name: /Continue with this answer/ }));
    expect(loadDraft()).toEqual({ q1_drawdown: "buy" });
    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeInTheDocument();
  });

  it("answers the FAQ from the docs", async () => {
    const u = user();
    render(<App />);
    const q = screen.getByRole("button", { name: /Is this financial advice/ });
    expect(q).toHaveAttribute("aria-expanded", "false");
    await u.click(q);
    expect(q).toHaveAttribute("aria-expanded", "true");
  });

  it("explore without an account leads to the quiz and then home", async () => {
    const u = user();
    render(<App />);
    await u.click(screen.getAllByRole("link", { name: "Explore without an account" })[0]);
    expect(await screen.findByTestId("onboarding-hero")).toBeInTheDocument();
  });
});

describe("entry routes", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useAppStore.getState().logout();
    window.location.hash = "";
  });

  it("redirects a signed-in visitor from / and /landing to /home", async () => {
    useAppStore.getState().setSession({ accessToken: "a", refreshToken: null, user: { id: "u", email: "a@example.invalid" } });
    useAppStore.getState().setIsOnboarded(true);
    window.location.hash = "#/";
    const { unmount } = render(<App />);
    expect(await screen.findByText(/Home Page/i)).toBeInTheDocument();
    unmount();
    window.location.hash = "#/landing";
    render(<App />);
    expect(await screen.findByText(/Home Page/i)).toBeInTheDocument();
    expect(window.location.hash).toBe("#/home");
  });

  it("sends a visitor with no session who opens an app route to the landing page", async () => {
    window.location.hash = "#/portfolio";
    render(<App />);
    expect((await screen.findAllByRole("link", { name: "Log in" })).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("onboarding-hero")).not.toBeInTheDocument();
    expect(window.location.hash).toBe("#/");
  });

  it("sends a signed-in user who has not finished the quiz to the quiz", async () => {
    useAppStore.getState().setSession({ accessToken: "a", refreshToken: null, user: { id: "u", email: "a@example.invalid" } });
    window.location.hash = "#/home";
    render(<App />);
    expect(await screen.findByTestId("onboarding-hero")).toBeInTheDocument();
  });
});
