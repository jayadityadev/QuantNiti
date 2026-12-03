import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../../src/frontend/App";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";
import { UNREACHABLE_MESSAGE } from "../../../../src/frontend/api/client";
import { AUTH_SESSION_STORAGE_KEY } from "../../../../src/frontend/api/session";

const authOk = {
  access_token: "access-1",
  refresh_token: "refresh-1",
  token_type: "bearer",
  user: { id: "u1", email: "new@example.invalid", full_name: "New User", is_active: true, is_guest: false },
};

class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

beforeAll(() => {
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = ObserverStub;
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ObserverStub;
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
});

const stubAuthApi = (response: () => Response) =>
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => Promise.resolve(String(url).includes("/api/auth/") ? response() : new Response("", { status: 503 })))
  );

async function fillLogin(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("Email address"), "new@example.invalid");
  await user.type(screen.getByLabelText("Password"), "secret123");
}

describe("auth pages", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useAppStore.getState().logout();
    window.location.hash = "";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows a clear message when the API is down (empty 500 from the dev proxy)", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));
    window.location.hash = "#/login";
    render(<App />);
    await fillLogin(user);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(/JSON/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("shows a clear message when fetch cannot connect", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    window.location.hash = "#/login";
    render(<App />);
    await fillLogin(user);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
  });

  it("validates inline and ties the message to the field with aria-describedby", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    window.location.hash = "#/signup";
    render(<App />);
    await user.type(await screen.findByLabelText("Email address"), "not-an-email");
    await user.type(screen.getByLabelText("Password"), "abc");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    const email = screen.getByLabelText("Email address");
    expect(email).toHaveAttribute("aria-invalid", "true");
    const message = document.getElementById(email.getAttribute("aria-describedby")!);
    expect(message).toHaveTextContent(/does not look right/i);
    expect(screen.getByLabelText("Full name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sets autocomplete attributes and can show the password", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/signup";
    render(<App />);
    expect(await screen.findByLabelText("Email address")).toHaveAttribute("autocomplete", "email");
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
  });

  it("links the two pages and leads back to the landing page", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/login";
    render(<App />);
    await user.click(await screen.findByRole("link", { name: "Create an account" }));
    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Log in" }));
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: /back to home/i }));
    expect((await screen.findAllByRole("link", { name: "Get started" })).length).toBeGreaterThan(0);
  });

  it("sign up goes to the quiz, then to home, and keeps the session", async () => {
    const user = userEvent.setup();
    stubAuthApi(() => new Response(JSON.stringify(authOk), { status: 200 }));
    window.location.hash = "#/signup";
    render(<App />);
    await user.type(await screen.findByLabelText("Full name"), "New User");
    await user.type(screen.getByLabelText("Email address"), "new@example.invalid");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByTestId("onboarding-hero")).toBeInTheDocument();
    expect(useAppStore.getState().isAuthenticated).toBe(true);
    expect(useAppStore.getState().isOnboarded).toBe(false);
    const stored = JSON.parse(localStorage.getItem(AUTH_SESSION_STORAGE_KEY) || "null");
    expect(stored).toMatchObject({ accessToken: "access-1", refreshToken: "refresh-1" });

    await user.click(screen.getByRole("button", { name: /Exit & preserve cash/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: /1 to 3 Months/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: /Capital Safety/ }));
    await user.click(screen.getByRole("button", { name: "See my profile" }));
    await user.click(await screen.findByRole("button", { name: /enter quantniti/i }));
    expect(await screen.findByText(/Home Page/i)).toBeInTheDocument();
    expect(useAppStore.getState().isOnboarded).toBe(true);
  }, 15000);

  it("log in goes straight to home when the account already has a persona, even on a device that never saw the quiz", async () => {
    const user = userEvent.setup();
    stubAuthApi(() => new Response(JSON.stringify({ ...authOk, user: { ...authOk.user, risk_persona: "Aggressive" } }), { status: 200 }));
    window.location.hash = "#/login";
    render(<App />);
    await fillLogin(user);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText(/Home Page/i)).toBeInTheDocument();
    expect(screen.queryByTestId("onboarding-hero")).not.toBeInTheDocument();
    expect(useAppStore.getState().isOnboarded).toBe(true);
    expect(useAppStore.getState().riskPersona).toBe("Aggressive");
  });

  it("log in to an account with no saved persona goes to the quiz, not to a default", async () => {
    const user = userEvent.setup();
    stubAuthApi(() => new Response(JSON.stringify({ ...authOk, user: { ...authOk.user, risk_persona: null } }), { status: 200 }));
    window.location.hash = "#/login";
    render(<App />);
    await fillLogin(user);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByTestId("onboarding-hero")).toBeInTheDocument();
    expect(useAppStore.getState().isOnboarded).toBe(false);
  });

  it("log out clears the session and returns to the landing page", async () => {
    const user = userEvent.setup();
    useAppStore.getState().signIn({ accessToken: "a", refreshToken: "r", user: authOk.user }, "Balanced");
    stubAuthApi(() => new Response("", { status: 503 }));
    window.location.hash = "#/home";
    render(<App />);
    await user.click(await screen.findByTestId("overflow-menu-btn"));
    await user.click(screen.getByTestId("auth-menu-btn"));
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/market noise/i));
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
    expect(useAppStore.getState().isAuthenticated).toBe(false);
    expect(window.location.hash).toBe("#/");
  });
});
