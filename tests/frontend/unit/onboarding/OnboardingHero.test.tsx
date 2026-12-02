import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { OnboardingHero } from "../../../../src/frontend/components/onboarding/OnboardingHero";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";

describe("OnboardingHero Component Seam", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useAppStore.setState({
      isOnboarded: false,
      riskPersona: "Balanced",
      horizon: "6M",
    });
  });

  it("opens on question 1 with progress and no welcome splash", () => {
    render(<MemoryRouter><OnboardingHero /></MemoryRouter>);
    expect(screen.getByText(/Your stocks dropped 15% in a week/i)).toBeInTheDocument();
    expect(screen.getByText(/Scenario 1/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();
  });

  it("resumes at the first unanswered question after a reload", async () => {
    sessionStorage.setItem("quantniti_onboarding_draft", JSON.stringify({ q1_drawdown: "hold" }));
    render(<MemoryRouter><OnboardingHero /></MemoryRouter>);
    expect(await screen.findByText(/How long can you leave your money invested/i)).toBeInTheDocument();
  });

  it("ignores a corrupt or stale draft and starts cleanly", () => {
    sessionStorage.setItem("quantniti_onboarding_draft", JSON.stringify({ q1_drawdown: "nonsense", q2_horizon: 7 }));
    render(<MemoryRouter><OnboardingHero /></MemoryRouter>);
    expect(screen.getByText(/Your stocks dropped 15% in a week/i)).toBeInTheDocument();
    sessionStorage.setItem("quantniti_onboarding_draft", "{not json");
    expect(() => render(<MemoryRouter><OnboardingHero /></MemoryRouter>)).not.toThrow();
  });

  it("navigates through all 3 quiz questions using large tappable cards", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OnboardingHero /></MemoryRouter>);

    // Question 1
    expect(await screen.findByText(/Your stocks dropped 15% in a week/i)).toBeInTheDocument();
    const q1Option = screen.getByRole("button", { name: /Exit & preserve cash/i });
    await user.click(q1Option);

    const nextBtn1 = screen.getByRole("button", { name: /continue|next/i });
    await user.click(nextBtn1);

    // Question 2
    expect(await screen.findByText(/How long can you leave your money invested/i)).toBeInTheDocument();
    const q2Option = screen.getByRole("button", { name: /1 to 3 Months/i });
    await user.click(q2Option);

    const nextBtn2 = screen.getByRole("button", { name: /continue|next/i });
    await user.click(nextBtn2);

    // Question 3
    expect(await screen.findByText(/What matters more to you/i)).toBeInTheDocument();
    const q3Option = screen.getByRole("button", { name: /Capital Safety/i });
    await user.click(q3Option);

    const finishBtn = screen.getByRole("button", { name: /see my profile|continue|next/i });
    await user.click(finishBtn);

    // Step 3 Result Screen
    expect(await screen.findByText(/Conservative Investor/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /enter quantniti/i })).toBeInTheDocument();
  });

  it("stores results in Zustand and localStorage and fires onComplete upon clicking 'Enter QuantNiti'", async () => {
    const user = userEvent.setup();
    const onCompleteMock = vi.fn();

    render(<MemoryRouter><OnboardingHero onComplete={onCompleteMock} /></MemoryRouter>);

    // Q1: Buy dip
    const q1Buy = await screen.findByRole("button", { name: /Buy the dip aggressively/i });
    await user.click(q1Buy);
    await user.click(screen.getByRole("button", { name: /continue|next/i }));

    // Q2: 1 Year or longer
    const q2Long = await screen.findByRole("button", { name: /1 Year or Longer/i });
    await user.click(q2Long);
    await user.click(screen.getByRole("button", { name: /continue|next/i }));

    // Q3: Risk-Adjusted Returns
    const q3Returns = await screen.findByRole("button", { name: /Risk-Adjusted Returns/i });
    await user.click(q3Returns);
    await user.click(screen.getByRole("button", { name: /see my profile|continue|next/i }));

    // Result shows Aggressive Investor
    expect(await screen.findByText(/Aggressive Investor/i)).toBeInTheDocument();

    // Click Enter QuantNiti
    const enterBtn = screen.getByRole("button", { name: /enter quantniti/i });
    await user.click(enterBtn);

    expect(onCompleteMock).toHaveBeenCalledTimes(1);
    expect(onCompleteMock).toHaveBeenCalledWith(
      expect.objectContaining({
        riskPersona: "Aggressive",
        horizon: "12M",
      })
    );

    // Verify Zustand state
    const state = useAppStore.getState();
    expect(state.isOnboarded).toBe(true);
    expect(state.riskPersona).toBe("Aggressive");
    expect(state.horizon).toBe("12M");

    // Verify localStorage
    expect(localStorage.getItem("quantniti_onboarded")).toBe("true");
    expect(localStorage.getItem("quantniti_risk_persona")).toBe("Aggressive");
    expect(sessionStorage.getItem("quantniti_onboarding_draft")).toBeNull();
  });
});
