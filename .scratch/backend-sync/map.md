# Backend Contract Parity Matrix

**Branch:** `feat/hallmark-restyle`
**Source Spec:** `.hallmark/BACKEND_HANDOFF.md`
**Live FastAPI:** `http://127.0.0.1:8000`

| Batch | Endpoint(s) | Method | Status | Resolution / Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Batch 1** | `/api/market/quote/^NSEI`, `/api/v1/market/quote/^NSEI` | `GET` | `MATCH` | `StockQuote` matches `NiftyQuotePayload`. |
| **Batch 1** | `/api/regime/current`, `/api/v1/regime/current` | `GET` | `MATCH` | `CurrentRegimeResponse` matches `RegimeTelemetry` (`probabilities`, `markov_analysis`). |
| **Batch 1** | `/api/v1/stream/ticks` | `GET` (SSE) | `MATCH` | Streams `event: tick` with `MarketTick` JSON (`^NSEI`, `RELIANCE`, etc.), `text/event-stream`. |
| **Batch 2** | `/api/explore/stocks` | `GET` | `MATCH` | `List[ExploreStockSummary]` (58 items) matches `ExploreStockItem[]`. |
| **Batch 2** | `/api/v1/stocks/explore` | `GET` | `MATCH` (was `DRIFT`) | Added `response_model=List[ExploreStockSummary]` in `src/app/api/app.py`. Warm cache returns in `0.01s`; cold-cache first call takes ~30s. |
| **Batch 2** | `/api/explore/profile/{symbol}` | `GET` | `MATCH` | `StockIntelligenceProfile` matches. |
| **Batch 2** | `/api/v1/literacy/all` | `GET` | `MATCH` | `LiteracyListResponse` (`total`, `categories`, `cards`) matches. |
| **Batch 2** | `/api/v1/reviews/stock/{symbol}`, `/api/v1/reviews/basket/{id}` | `GET` | `MATCH` | `ReviewsListResponse` (`summary`, `reviews`) matches. |
| **Batch 2** | `/api/v1/reviews/submit` | `POST` | `MATCH` | `ReviewSubmissionRequest` -> `ReviewSubmissionResponse` matches. |
| **Batch 2** | `/api/backtest/compare`, `/api/backtest/shootout` | `GET` / `POST` | `MATCH` (was `DRIFT`) | Added `StrategyComparisonRow`, `BacktestCompareResponse`, `ShootoutBestInClass`, `ShootoutStrategyItem`, `ShootoutResponse` in `src/app/core/models.py` and wired `response_model` in `src/app/api/routes/backtest.py`. |
| **Batch 2** | `/api/backtest/run` | `POST` | `MATCH` | `BacktestRequest` -> `BacktestResponse` matches. |
| **Batch 3** | `/api/v1/grow/recommend` | `POST` | `MATCH` | `BasketRecommendationRequest` -> `BasketRecommendationResponse` matches `GrowBasketResponse` (expects `RiskPersona` values `"Conservative"`, `"Balanced"`, `"Aggressive"`, `"ESG-Conscious"`). |
| **Batch 3** | `/api/v1/portfolios/activate` | `POST` | `MATCH` | `CreatePortfolioRequest` -> `PortfolioState` matches `ActivatedPortfolioPayload`. |
| **Batch 3** | `/api/v1/portfolios`, `/api/v1/portfolios/{id}`, `/api/v1/portfolio/{id}/rebalance/apply` | `GET` / `POST` / `DELETE` | `MATCH` | `PortfolioState` / `List[PortfolioState]` matches `PortfolioData`. |
| **Batch 3** | `/api/portfolio/compounding` | `POST` | `MATCH` | `CompoundingRequest` -> `CompoundingResponse` matches `CompoundingTrajectoryData`. |
| **Batch 4** | `/api/auth/login`, `/api/auth/register` | `POST` | `MATCH` (was `DRIFT`) | Typed `AuthResponse.user` as `UserResponse` in `src/app/api/routes/auth.py` with `_build_user_response()`. |
| **Batch 4** | `/api/alerts`, `/api/alerts/mark-all-read`, `/api/notifications/subscribe` | `GET` / `POST` | `MATCH` | `SmartAlertsResponse` matches. |
| **Batch 4** | `/api/chat/status`, `/api/chat` | `GET` / `POST` | `MATCH` | `ChatStatusResponse` and `ChatMessageResponse` match (`503` on `/api/chat` when `google-genai` SDK is absent). |
