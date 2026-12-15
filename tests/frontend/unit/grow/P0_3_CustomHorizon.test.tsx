import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { Step2Horizon } from "../../../../src/frontend/components/grow/Step2Horizon";
import { GrowPage } from "../../../../src/frontend/pages/GrowPage";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";
import { callsTo, mockApi } from "../../support/mockApi";
import { BASKET } from "../../support/fixtures";
import { signInAs, signedOutGuest } from "../../support/auth";

describe("P0-3 Custom Horizon Wizard Characterization", () => {
  beforeEach(() => {
    signedOutGuest();
    signInAs();
    useAppStore.setState({
      capital: 50000,
      horizon: "6M",
      riskPersona: "Balanced",
      currentBasket: null,
      portfolios: [],
      activePortfolioId: null,
    });
  });

  it("initializes Step2Horizon slider value and display to match the selected 6M preset", () => {
    render(
      <Step2Horizon
        horizon="6M"
        onHorizonChange={vi.fn()}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );

    const slider = screen.getByLabelText(/custom horizon in months/i) as HTMLInputElement;
    expect(slider.value).toBe("6");
    expect(screen.queryByText(/9\s*Months/i)).not.toBeInTheDocument();
  });

  it("emits 24M when dragging custom slider and syncs back to 12 when clicking 12M preset", async () => {
    const onHorizonChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Step2Horizon
        horizon="6M"
        onHorizonChange={onHorizonChange}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );

    const slider = screen.getByLabelText(/custom horizon in months/i) as HTMLInputElement;
    fireEvent.change(slider, { target: { value: "24" } });
    expect(onHorizonChange).toHaveBeenCalledWith("24M");
    expect(slider.value).toBe("24");
    expect(screen.getByText(/24\s*Months/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /12 Months/i }));
    expect(onHorizonChange).toHaveBeenCalledWith("12M");
    expect(slider.value).toBe("12");
  });

  it("regression guard: submits custom 24M horizon from GrowPage wizard to POST /api/grow/recommend", async () => {
    const customBasket = {
      ...BASKET,
      horizon: "24M",
      growth_projections: { ...BASKET.growth_projections, horizon: "24M" },
    };
    const fetchMock = mockApi({
      "POST /api/grow/recommend": customBasket,
      [`GET /api/reviews/basket/${customBasket.basket_id}`]: {
        target_type: "basket",
        target_id: customBasket.basket_id,
        summary: { average_rating: 0, total_reviews: 0, verified_reviews_count: 0, rating_distribution: {} },
        reviews: [],
      },
    });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/grow"]}>
        <GrowPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: /continue to horizon/i }));
    const slider = await screen.findByLabelText(/custom horizon in months/i);
    fireEvent.change(slider, { target: { value: "24" } });

    await user.click(screen.getByRole("button", { name: /continue to persona/i }));
    await user.click(await screen.findByRole("button", { name: /generate ai basket/i }));

    expect(await screen.findByText(/Your optimized AI basket/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, "POST /api/grow/recommend")[0].body).toEqual({
      capital: 50000,
      horizon: "24M",
      risk_persona: "Balanced",
    });
  });
});
