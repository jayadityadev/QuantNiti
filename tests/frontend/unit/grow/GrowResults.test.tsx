import { describe, it, expect, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { GrowPage } from "../../../../src/frontend/pages/GrowPage";
import { useAppStore } from "../../../../src/frontend/store/useAppStore";
import { apiError, callsTo, mockApi, mockApiOffline } from "../../support/mockApi";
import { BASKET, PORTFOLIO } from "../../support/fixtures";
import { signInAs, signedOutGuest } from "../../support/auth";
import type { ReviewsListResponse } from "../../../../src/frontend/api/types";

const NO_REVIEWS: ReviewsListResponse = {
  target_type: "basket",
  target_id: BASKET.basket_id,
  summary: { average_rating: 0, total_reviews: 0, verified_reviews_count: 0, rating_distribution: {} },
  reviews: [],
};

const routes = () => ({
  "POST /api/grow/recommend": BASKET,
  "POST /api/portfolios/activate": PORTFOLIO,
  [`GET /api/reviews/basket/${BASKET.basket_id}`]: NO_REVIEWS,
});

const Where = () => <span data-testid="where">{useLocation().pathname}</span>;

const renderGrow = () =>
  render(
    <MemoryRouter initialEntries={["/grow"]}>
      <GrowPage />
      <Where />
    </MemoryRouter>
  );

async function generateBasket(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /continue to horizon/i }));
  await user.click(await screen.findByRole("button", { name: /continue to persona/i }));
  await user.click(await screen.findByRole("button", { name: /generate ai basket/i }));
}

describe("Grow guided flow and results", () => {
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
    mockApi(routes());
  });

  it("labels each allocation's HRP target apart from the whole shares actually bought", async () => {
    const basket = {
      ...BASKET,
      allocations: [
        { ...BASKET.allocations[0], weight: 0.1, target_amount: 5000, shares: 0, shares_approx: 0, allocated_amount: 0, actual_weight: 0, current_price: 6200 },
        { ...BASKET.allocations[1], weight: 0.9, target_amount: 45000, shares: 3, shares_approx: 3, allocated_amount: 44100, actual_weight: 0.882, current_price: 14700 },
        { ...BASKET.allocations[2], symbol: "LIQUIDBEES", weight: 0, target_amount: 0, shares: 4, shares_approx: 4, allocated_amount: 4000, actual_weight: 0.08, current_price: 1000 },
      ],
    };
    mockApi({ ...routes(), "POST /api/grow/recommend": basket });
    const user = userEvent.setup();
    renderGrow();
    await generateBasket(user);

    expect(await screen.findByText(/Whole shares bought · HRP target weight/i)).toBeInTheDocument();
    const row = (symbol: string) => screen.getByText(symbol).closest("div.flex.items-center.justify-between") as HTMLElement;
    expect(row(BASKET.allocations[0].symbol)).toHaveTextContent(/No whole share bought.*10\.0%target/);
    expect(row(BASKET.allocations[1].symbol)).toHaveTextContent(/Bought 3 shares, ₹44,100 \(88\.2%\).*90\.0%target/);
    expect(row("LIQUIDBEES")).toHaveTextContent(/Bought 4 shares, ₹4,000 \(8\.0%\).*Leftover cash/);
    expect(row("LIQUIDBEES")).not.toHaveTextContent("0.0%");
  });

  it("walks through 3 wizard steps and renders summary pills when progressing", async () => {
    const user = userEvent.setup();
    renderGrow();

    expect(screen.getByText("Fifty Thousand Only")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /continue to horizon/i }));

    expect(await screen.findByText(/Choose your investment horizon/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Capital: ₹50,000/i })).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: /continue to persona/i }));

    expect(await screen.findByText(/Select your risk tolerance/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Horizon: 6M/i })).toBeInTheDocument();
  });

  it("sends the chosen inputs to /api/grow/recommend and shows the basket the API returned", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi(routes());
    renderGrow();
    await generateBasket(user);

    expect(await screen.findByText(/Your Optimized AI Basket/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, "POST /api/grow/recommend")[0].body).toEqual({
      capital: 50000,
      horizon: "6M",
      risk_persona: "Balanced",
    });
    for (const symbol of ["RELIANCE", "TCS", "GOLDBEES", "HDFCBANK"]) {
      expect(screen.getByText(symbol)).toBeInTheDocument();
    }
    expect(screen.getByText(/Pessimistic \(Q10\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Base Case \(Q50\)/i)).toBeInTheDocument();
    expect(screen.getByText("+9.4%")).toBeInTheDocument();
    expect(screen.getByText("-3.5%")).toBeInTheDocument();
    expect(screen.getByText("6.2%")).toBeInTheDocument();
    expect(screen.getByText("1.4x")).toBeInTheDocument();
  });

  it("says CVaR and diversification are not available when the API leaves them out", async () => {
    useAppStore.setState({ currentBasket: { ...BASKET, cvar_95_pct: null, diversification_ratio: null } });
    renderGrow();
    expect(await screen.findByText(/Your Optimized AI Basket/i)).toBeInTheDocument();
    expect(screen.getAllByText("Not available")).toHaveLength(2);
    expect(screen.queryByText("14.2%")).not.toBeInTheDocument();
    expect(screen.queryByText("1.85x")).not.toBeInTheDocument();
  });

  it("shows the offline state, stays on the persona step and builds no basket when the server is down", async () => {
    const user = userEvent.setup();
    mockApiOffline();
    renderGrow();
    await generateBasket(user);

    expect(await screen.findByText("Can't reach the QuantNiti server")).toBeInTheDocument();
    expect(screen.getByText(/Select your risk tolerance/i)).toBeInTheDocument();
    expect(screen.queryByText(/Your Optimized AI Basket/i)).not.toBeInTheDocument();
    expect(useAppStore.getState().currentBasket).toBeNull();

    mockApi(routes());
    await user.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText(/Your Optimized AI Basket/i)).toBeInTheDocument();
  });

  it("shows the API's message when it refuses the request", async () => {
    const user = userEvent.setup();
    mockApi({ ...routes(), "POST /api/grow/recommend": apiError(422, "Capital is below the minimum.") });
    renderGrow();
    await generateBasket(user);
    expect(await screen.findByText("Capital is below the minimum.")).toBeInTheDocument();
  });

  it("deep dive shows the ESG score, the four trust pillars and benchmarks from the basket, and an empty reviews state", async () => {
    useAppStore.setState({ currentBasket: BASKET });
    const user = userEvent.setup();
    renderGrow();

    await user.click(await screen.findByRole("button", { name: /see deep dive/i }));
    expect(await screen.findByText(/Trust & Intelligence Card/i)).toBeInTheDocument();
    expect(screen.getByText("82.5")).toBeInTheDocument();
    expect(screen.getByText("Strong ESG")).toBeInTheDocument();
    expect(screen.getByText("58% backtested hit rate")).toBeInTheDocument();
    expect(screen.getByText("Capped near 12% drawdown")).toBeInTheDocument();
    expect(screen.getByText("Save about 700 a year versus a distributor")).toBeInTheDocument();
    expect(screen.getByText("7% Bank Fixed Deposit")).toBeInTheDocument();
    expect(screen.getByText("NIFTY 50 Benchmark")).toBeInTheDocument();

    expect(screen.getByText(/Community Reviews (and|&) Legitimacy/i)).toBeInTheDocument();
    expect(await screen.findByText("No reviews for this basket yet")).toBeInTheDocument();
    // no invented testimonials or rating
    expect(screen.queryByText(/Arjun M/)).not.toBeInTheDocument();
    expect(screen.queryByText("4.9")).not.toBeInTheDocument();
  });

  it("deep dive shows real reviews with their summary", async () => {
    useAppStore.setState({ currentBasket: BASKET });
    mockApi({
      ...routes(),
      [`GET /api/reviews/basket/${BASKET.basket_id}`]: {
        ...NO_REVIEWS,
        summary: { average_rating: 4.5, total_reviews: 2, verified_reviews_count: 1, rating_distribution: {} },
        reviews: [
          { id: "r1", target_type: "basket", target_id: BASKET.basket_id, user_name: "Asha", rating: 5, review_text: "Clear and honest.", status: "VERIFIED" },
        ],
      },
    });
    const user = userEvent.setup();
    renderGrow();
    await user.click(await screen.findByRole("button", { name: /see deep dive/i }));
    expect(await screen.findByText("Clear and honest.")).toBeInTheDocument();
    expect(screen.getByText("4.5")).toBeInTheDocument();
  });

  it("deep dive shows the offline state for reviews when the reviews request fails", async () => {
    useAppStore.setState({ currentBasket: BASKET });
    mockApi({ ...routes(), [`GET /api/reviews/basket/${BASKET.basket_id}`]: apiError(500, "Reviews are down.") });
    const user = userEvent.setup();
    renderGrow();
    await user.click(await screen.findByRole("button", { name: /see deep dive/i }));
    expect(await screen.findByText("Reviews are down.")).toBeInTheDocument();
    expect(screen.queryByText(/Arjun M/)).not.toBeInTheDocument();
  });

  it("tracking a basket asks the server to activate it, saves the portfolio it returns and opens Portfolio", async () => {
    useAppStore.setState({ currentBasket: BASKET });
    const user = userEvent.setup();
    const fetchMock = mockApi(routes());
    renderGrow();

    await user.click(await screen.findByRole("button", { name: /track in virtual paper portfolio/i }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/portfolio"));
    expect(callsTo(fetchMock, "POST /api/portfolios/activate")[0].body).toEqual({
      basket_id: BASKET.basket_id,
      name: "AI Basket (Balanced)",
      capital: 50000,
      horizon: "6M",
      risk_persona: "Balanced",
    });
    expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual([PORTFOLIO.portfolio_id]);
    expect(useAppStore.getState().activePortfolioId).toBe(PORTFOLIO.portfolio_id);
  });

  it("a guest is asked to sign up to track a basket, and nothing is sent to the portfolio endpoints", async () => {
    signedOutGuest();
    useAppStore.setState({ currentBasket: BASKET });
    const user = userEvent.setup();
    const fetchMock = mockApi(routes());
    renderGrow();

    await user.click(await screen.findByRole("button", { name: /sign up to track this basket/i }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/signup"));
    expect(callsTo(fetchMock, "POST /api/portfolios/activate")).toHaveLength(0);
    expect(useAppStore.getState().portfolios).toEqual([]);
  });

  it("changing the persona on Grow saves it to the account", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ ...routes(), "PUT /api/auth/me/persona": { id: "user-a", is_guest: false } });
    renderGrow();
    await user.click(screen.getByRole("button", { name: /continue to horizon/i }));
    await user.click(await screen.findByRole("button", { name: /continue to persona/i }));
    await user.click(await screen.findByRole("button", { name: /aggressive/i }));
    await waitFor(() => expect(callsTo(fetchMock, "PUT /api/auth/me/persona")).toHaveLength(1));
    expect(callsTo(fetchMock, "PUT /api/auth/me/persona")[0].body).toEqual({ persona: "Aggressive" });
    expect(useAppStore.getState().riskPersona).toBe("Aggressive");
  });

  it("does not pretend a portfolio was created when activation fails: shows the error, saves nothing, stays on Grow", async () => {
    useAppStore.setState({ currentBasket: BASKET });
    const user = userEvent.setup();
    mockApi({ ...routes(), "POST /api/portfolios/activate": apiError(404, "Basket expired.") });
    renderGrow();

    await user.click(await screen.findByRole("button", { name: /track in virtual paper portfolio/i }));
    expect(await screen.findByText("Basket expired.")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("/grow");
    expect(useAppStore.getState().portfolios).toEqual([]);
  });

  it("a second Track press while activation is pending sends no second activation", async () => {
    useAppStore.setState({ currentBasket: BASKET });
    let release: (value: unknown) => void = () => {};
    const fetchMock = mockApi({
      ...routes(),
      "POST /api/portfolios/activate": () => new Promise((resolve) => (release = resolve)).then(() => PORTFOLIO),
    });
    renderGrow();
    const track = await screen.findByRole("button", { name: /Track in virtual paper portfolio/i });
    fireEvent.click(track);
    fireEvent.click(track);
    await waitFor(() => expect(callsTo(fetchMock, "POST /api/portfolios/activate")).toHaveLength(1));
    expect(screen.getByRole("button", { name: /Track in virtual paper portfolio/i })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Track in virtual paper portfolio/i }));

    release(undefined);
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/portfolio"));
    expect(callsTo(fetchMock, "POST /api/portfolios/activate")).toHaveLength(1);
    expect(useAppStore.getState().portfolios.map((p) => p.portfolio_id)).toEqual([PORTFOLIO.portfolio_id]);
  });
});
