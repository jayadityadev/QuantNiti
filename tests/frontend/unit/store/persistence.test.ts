import { describe, it, expect, beforeEach, vi } from "vitest";
import { PORTFOLIO } from "../../support/fixtures";

async function freshStore() {
  vi.resetModules();
  return (await import("../../../../src/frontend/store/useAppStore")).useAppStore;
}

describe("store reads what earlier builds saved", () => {
  beforeEach(() => localStorage.clear());

  const DEVICE_GOAL = { ...PORTFOLIO, portfolio_id: "local_1764730000002", name: "Cash goal", holdings: [] };

  it("restores onboarding, persona, a guest's device goals, selection and learned concepts from their existing keys", async () => {
    localStorage.setItem("quantniti_onboarded", "true");
    localStorage.setItem("quantniti_risk_persona", "Aggressive");
    localStorage.setItem("quantniti_portfolios", JSON.stringify([DEVICE_GOAL]));
    localStorage.setItem("quantniti_active_portfolio_id", DEVICE_GOAL.portfolio_id);
    localStorage.setItem("quantniti_learned_concepts", JSON.stringify(["sharpe_ratio"]));

    const state = (await freshStore()).getState();

    expect(state.isOnboarded).toBe(true);
    expect(state.riskPersona).toBe("Aggressive");
    expect(state.portfolios.map((p) => p.portfolio_id)).toEqual([DEVICE_GOAL.portfolio_id]);
    expect(state.activePortfolioId).toBe(DEVICE_GOAL.portfolio_id);
    expect(state.learnedConcepts.has("sharpe_ratio")).toBe(true);
    expect(state.isAuthenticated).toBe(false);
  });

  it("restores a stored session, and reads no portfolios from the device for it: the server's list is loaded instead", async () => {
    localStorage.setItem("quantniti_portfolios", JSON.stringify([DEVICE_GOAL, PORTFOLIO]));
    localStorage.setItem("quantniti_active_portfolio_id", PORTFOLIO.portfolio_id);
    localStorage.setItem(
      "quantniti_auth_session",
      JSON.stringify({ accessToken: "a", refreshToken: "r", user: { id: "u1", email: "me@example.com" } })
    );

    const state = (await freshStore()).getState();

    expect(state.isAuthenticated).toBe(true);
    expect(state.user?.email).toBe("me@example.com");
    expect(state.portfolios).toEqual([]);
    expect(state.activePortfolioId).toBeNull();
  });

  it("falls back to defaults when saved values are damaged", async () => {
    localStorage.setItem("quantniti_risk_persona", "Reckless");
    localStorage.setItem("quantniti_portfolios", "{not json");
    localStorage.setItem("quantniti_learned_concepts", JSON.stringify({ nope: 1 }));

    const state = (await freshStore()).getState();

    expect(state.riskPersona).toBe("Balanced");
    expect(state.portfolios).toEqual([]);
    expect(state.learnedConcepts.size).toBe(0);
    expect(state.isOnboarded).toBe(false);
  });

  it("writes the same keys back so the next load sees the change", async () => {
    const store = await freshStore();
    store.getState().setIsOnboarded(true);
    store.getState().setRiskPersona("Conservative");
    store.getState().setPortfolios([DEVICE_GOAL]);

    expect(localStorage.getItem("quantniti_onboarded")).toBe("true");
    expect(localStorage.getItem("quantniti_risk_persona")).toBe("Conservative");
    expect(JSON.parse(localStorage.getItem("quantniti_portfolios") ?? "[]")).toHaveLength(1);
    expect(localStorage.getItem("quantniti_active_portfolio_id")).toBe(DEVICE_GOAL.portfolio_id);
  });
});

describe("modal back-button entries", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "");
  });

  it("removes the entry a closed sheet pushed, so Back is not needed twice", async () => {
    const store = await freshStore();

    store.getState().openModal("nitibot");
    expect(window.history.state?.modalOpen).toBe(true);

    store.getState().closeModal();
    await vi.waitFor(() => expect(window.history.state?.modalOpen).not.toBe(true));
    expect(store.getState().activeModal).toBeNull();
  });

  it("opening one sheet over another keeps a single entry", async () => {
    const store = await freshStore();
    const push = vi.spyOn(window.history, "pushState");

    store.getState().openModal("notifications");
    store.getState().openModal("competitors");

    expect(push).toHaveBeenCalledTimes(1);
    push.mockRestore();
    expect(store.getState().activeModal).toBe("competitors");
  });
});
