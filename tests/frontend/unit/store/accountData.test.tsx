import { describe, it, expect, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { OnboardingHero } from "../../../../src/frontend/components/onboarding/OnboardingHero";
import App from "../../../../src/frontend/App";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";
import { AUTH_SESSION_STORAGE_KEY } from "../../../../src/frontend/api/session";
import { apiError, callsTo, mockApi } from "../../support/mockApi";
import { PORTFOLIO } from "../../support/fixtures";
import { USER_A, USER_B, signInAs, signedOutGuest } from "../../support/auth";

const DEVICE_GOAL = { ...PORTFOLIO, portfolio_id: "local_1764730000002", name: "Guest cash goal", holdings: [] };
const A_PORTFOLIO = { ...PORTFOLIO, portfolio_id: "port_aaaa1111", name: "Asha retirement" };

const session = (user: typeof USER_A, token: string) => ({ accessToken: token, refreshToken: `${token}-r`, user });

function everythingOnDevice(): string {
  const parts: string[] = [];
  for (const store of [localStorage, sessionStorage]) {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)!;
      parts.push(`${key}=${store.getItem(key)}`);
    }
  }
  return parts.join("\n");
}

describe("signing out", () => {
  beforeEach(() => signedOutGuest());

  it("clears the signed-in user's portfolios, persona, learned concepts, quiz draft and session from memory and the device", () => {
    const store = useAppStore.getState();
    store.signIn(session(USER_A, "tok-a"), "Aggressive");
    useAppStore.getState().setPortfolios([A_PORTFOLIO]);
    useAppStore.getState().toggleLearnedConcept("sharpe_ratio");
    useAppStore.getState().setCurrentBasket({ basket_id: "b1" } as never);
    sessionStorage.setItem("quantniti_onboarding_draft", JSON.stringify({ q1_drawdown: "buy" }));
    localStorage.setItem("quantniti_deleted_portfolio_ids", JSON.stringify(["port_old"]));

    useAppStore.getState().logout();

    const after = useAppStore.getState();
    expect(after.isAuthenticated).toBe(false);
    expect(after.user).toBeNull();
    expect(after.token).toBeNull();
    expect(after.portfolios).toEqual([]);
    expect(after.activePortfolioId).toBeNull();
    expect(after.riskPersona).toBe("Balanced");
    expect(after.isOnboarded).toBe(false);
    expect(after.currentBasket).toBeNull();
    expect(after.learnedConcepts.size).toBe(0);
    const left = everythingOnDevice();
    for (const trace of ["tok-a", "Asha retirement", "port_aaaa1111", "Aggressive", "sharpe_ratio", "port_old", "q1_drawdown", USER_A.email]) {
      expect(left).not.toContain(trace);
    }
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("a different user signing in on the same browser sees none of the previous user's data", () => {
    useAppStore.getState().signIn(session(USER_A, "tok-a"), "Conservative");
    useAppStore.getState().setPortfolios([A_PORTFOLIO]);
    useAppStore.getState().logout();

    useAppStore.getState().signIn(session(USER_B, "tok-b"), null);

    const b = useAppStore.getState();
    expect(b.user?.id).toBe("user-b");
    expect(b.portfolios).toEqual([]);
    expect(b.activePortfolioId).toBeNull();
    expect(b.isOnboarded).toBe(false);
    expect(b.riskPersona).toBe("Balanced");
    expect(everythingOnDevice()).not.toContain("Asha retirement");
    expect(everythingOnDevice()).not.toContain("Conservative");
  });

  it("starts a new assistant conversation, so the next user's NitiBot does not carry the previous user's chat", () => {
    useAppStore.getState().signIn(session(USER_A, "tok-a"), "Conservative");
    const asA = useAppStore.getState().nitibotSessionId;
    useAppStore.getState().logout();
    const asGuest = useAppStore.getState().nitibotSessionId;
    useAppStore.getState().signIn(session(USER_B, "tok-b"), null);
    const asB = useAppStore.getState().nitibotSessionId;
    expect(new Set([asA, asGuest, asB]).size).toBe(3);
  });

  it("an account switch without a sign-out in between still starts clean", () => {
    useAppStore.getState().signIn(session(USER_A, "tok-a"), "Conservative");
    useAppStore.getState().setPortfolios([A_PORTFOLIO]);
    useAppStore.getState().signIn(session(USER_B, "tok-b"), "Aggressive");
    expect(useAppStore.getState().portfolios).toEqual([]);
    expect(useAppStore.getState().riskPersona).toBe("Aggressive");
  });

  it("returns an unexpected sign-out to the landing page with a brief message", async () => {
    signInAs();
    window.location.hash = "#/home";
    useAppStore.getState().logout("Your session ended, so you were signed out. Sign in again to pick up where you left off.");
    mockApi({});
    render(<App />);
    expect(await screen.findByRole("status")).toHaveTextContent(/your session ended/i);
  });
});

describe("a guest's device goals", () => {
  beforeEach(() => signedOutGuest());

  it("stay on the device, are not shown as the signed-in user's, and come back only after signing out", () => {
    localStorage.setItem("quantniti_portfolios", JSON.stringify([DEVICE_GOAL]));
    useAppStore.setState({ portfolios: [DEVICE_GOAL], activePortfolioId: DEVICE_GOAL.portfolio_id });

    useAppStore.getState().signIn(session(USER_A, "tok-a"), "Balanced");
    expect(useAppStore.getState().portfolios).toEqual([]);

    // The signed-in user's own portfolios are never written over the guest's stored goals
    useAppStore.getState().setPortfolios([A_PORTFOLIO]);
    expect(JSON.parse(localStorage.getItem("quantniti_portfolios")!)).toEqual([DEVICE_GOAL]);
    expect(everythingOnDevice()).not.toContain("port_aaaa1111");

    useAppStore.getState().logout();
    expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual([DEVICE_GOAL.portfolio_id]);
    expect(useAppStore.getState().activePortfolioId).toBe(DEVICE_GOAL.portfolio_id);
  });
});

describe("the risk persona", () => {
  const withAnsweredQuiz = () =>
    sessionStorage.setItem(
      "quantniti_onboarding_draft",
      JSON.stringify({ q1_drawdown: "buy", q2_horizon: "long", q3_priority: "returns" })
    );
  const renderQuiz = () =>
    render(
      <MemoryRouter>
        <OnboardingHero />
      </MemoryRouter>
    );

  beforeEach(() => signedOutGuest());

  it("is saved to the server when a signed-in user finishes the quiz", async () => {
    signInAs();
    useAppStore.setState({ isOnboarded: false });
    withAnsweredQuiz();
    const fetchMock = mockApi({ "PUT /api/auth/me/persona": { id: "user-a", is_guest: false, risk_persona: "Aggressive" } });
    const user = userEvent.setup();
    renderQuiz();

    await user.click(await screen.findByRole("button", { name: /enter quantniti/i }));

    await waitFor(() => expect(useAppStore.getState().isOnboarded).toBe(true));
    expect(callsTo(fetchMock, "PUT /api/auth/me/persona")[0].body).toEqual({ persona: "Aggressive" });
    expect(useAppStore.getState().riskPersona).toBe("Aggressive");
  });

  it("is not marked done, and the user is told, when the server cannot save it", async () => {
    signInAs();
    useAppStore.setState({ isOnboarded: false });
    withAnsweredQuiz();
    mockApi({ "PUT /api/auth/me/persona": apiError(500, "Boom") });
    const user = userEvent.setup();
    renderQuiz();

    await user.click(await screen.findByRole("button", { name: /enter quantniti/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not save your profile/i);
    expect(useAppStore.getState().isOnboarded).toBe(false);
    expect(screen.getByRole("button", { name: /enter quantniti/i })).toBeEnabled();
  });

  it("stays on the device for a guest: nothing is sent to the server", async () => {
    withAnsweredQuiz();
    const fetchMock = mockApi({});
    const user = userEvent.setup();
    renderQuiz();

    await user.click(await screen.findByRole("button", { name: /enter quantniti/i }));

    await waitFor(() => expect(useAppStore.getState().isOnboarded).toBe(true));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem("quantniti_risk_persona")).toBe("Aggressive");
  });

  it("is loaded for a returning user on a new device, replacing the default and skipping the quiz", async () => {
    // A stored session, but this device never saw the quiz (no persona, not onboarded)
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session(USER_A, "tok-a")));
    useAppStore.setState({ ...session(USER_A, "tok-a"), user: USER_A, token: "tok-a", refreshToken: "tok-a-r", isAuthenticated: true, isOnboarded: false, riskPersona: "Balanced" });
    mockApi({
      "GET /api/auth/me": { ...USER_A, is_active: true, is_guest: false, risk_persona: "ESG-Conscious" },
      "GET /api/portfolios": [],
    });
    window.location.hash = "#/home";
    render(<App />);

    await waitFor(() => expect(useAppStore.getState().riskPersona).toBe("ESG-Conscious"));
    expect(useAppStore.getState().isOnboarded).toBe(true);
    expect(await screen.findByText(/Home Page/i)).toBeInTheDocument();
  });

  it("uploads the one a device kept from before the server stored personas, when the account has none", async () => {
    signInAs();
    useAppStore.setState({ riskPersona: "Conservative", isOnboarded: true });
    const fetchMock = mockApi({
      "GET /api/auth/me": { ...USER_A, is_active: true, is_guest: false, risk_persona: null },
      "GET /api/portfolios": [],
      "PUT /api/auth/me/persona": { ...USER_A, is_guest: false, risk_persona: "Conservative" },
    });
    window.location.hash = "#/home";
    render(<App />);
    await waitFor(() => expect(callsTo(fetchMock, "PUT /api/auth/me/persona")).toHaveLength(1));
    expect(callsTo(fetchMock, "PUT /api/auth/me/persona")[0].body).toEqual({ persona: "Conservative" });
  });
});

describe("a garbage access token", () => {
  it("is recovered by one refresh at start-up and the user stays signed in", async () => {
    signInAs(USER_A, { accessToken: "garbage", refreshToken: "refresh-1" });
    let meCalls = 0;
    const fetchMock = mockApi({
      "GET /api/auth/me": () =>
        ++meCalls === 1
          ? { id: "guest-demo", email: "", is_active: true, is_guest: true }
          : { ...USER_A, is_active: true, is_guest: false, risk_persona: "Balanced" },
      "POST /api/auth/refresh": { access_token: "fresh", refresh_token: "refresh-2", token_type: "bearer" },
      "GET /api/portfolios": [],
    });
    window.location.hash = "#/home";
    render(<App />);
    await act(async () => {});
    await waitFor(() => expect(useAppStore.getState().token).toBe("fresh"));
    expect(callsTo(fetchMock, "POST /api/auth/refresh")).toHaveLength(1);
    expect(useAppStore.getState().isAuthenticated).toBe(true);
  });
});
