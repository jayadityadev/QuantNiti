import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { HashRouter, Routes, Route } from "react-router-dom";
import { AuthModal } from "../../../../src/frontend/components/auth/AuthModal";
import { LandingPage } from "../../../../src/frontend/components/landing/LandingPage";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";
import {
  API_UNREACHABLE_MESSAGE,
  AUTH_SESSION_STORAGE_KEY,
} from "../../../../src/frontend/services/authSession";

const authOk = {
  access_token: "access-1",
  refresh_token: "refresh-1",
  token_type: "bearer",
  user: { id: "u1", email: "new@example.invalid", full_name: "New User", is_active: true, is_guest: false },
};

function fillAndSubmit(email = "new@example.invalid", password = "secret123") {
  fireEvent.change(screen.getByPlaceholderText("investor@quantniti.in"), { target: { value: email } });
  fireEvent.change(screen.getByPlaceholderText("••••••••"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: /sign in to workspace/i }));
}

describe("auth flow", () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.getState().logout();
    useAppStore.getState().setIsOnboarded(false);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows a clear message when the API is down (empty 500 from the dev proxy)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));
    render(<AuthModal isOpen onClose={() => {}} />);
    fillAndSubmit();
    expect(await screen.findByText(API_UNREACHABLE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(/JSON/)).not.toBeInTheDocument();
  });

  it("shows a clear message when fetch cannot connect", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    render(<AuthModal isOpen onClose={() => {}} />);
    fillAndSubmit();
    expect(await screen.findByText(API_UNREACHABLE_MESSAGE)).toBeInTheDocument();
  });

  it("persists the session so a reload keeps the user signed in, and logout clears it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(authOk), { status: 200 })));
    const onClose = vi.fn();
    render(<AuthModal isOpen onClose={onClose} />);
    fillAndSubmit();
    await waitFor(() => expect(onClose).toHaveBeenCalled());

    const state = useAppStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.token).toBe("access-1");
    expect(state.refreshToken).toBe("refresh-1");
    const stored = JSON.parse(localStorage.getItem(AUTH_SESSION_STORAGE_KEY) || "null");
    expect(stored).toMatchObject({ accessToken: "access-1", refreshToken: "refresh-1" });
    expect(stored.user.email).toBe("new@example.invalid");

    useAppStore.getState().logout();
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
    expect(useAppStore.getState().isAuthenticated).toBe(false);
  });

  it("leaves the landing page for the app after signing in", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          String(url).includes("/api/auth/")
            ? new Response(JSON.stringify(authOk), { status: 200 })
            : new Response("", { status: 503 })
        )
      )
    );
    window.location.hash = "#/landing";
    render(
      <HashRouter>
        <Routes>
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/home" element={<div>home page</div>} />
        </Routes>
      </HashRouter>
    );
    fireEvent.click(screen.getByRole("button", { name: /launch workspace/i }));
    fillAndSubmit();
    expect(await screen.findByText("home page")).toBeInTheDocument();
    expect(useAppStore.getState().isOnboarded).toBe(true);
  });
});
