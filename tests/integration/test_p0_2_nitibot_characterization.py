"""Characterization tests for P0-2: NitiBot AI Assistant.

Covers:
1. Authentication required on POST /api/chat (401 when anonymous, never calls LLM).
2. Per-user rate limiting (429 with Retry-After) without blocking other users.
3. Input length bounds on message and session_id (422).
4. Bounded LRU session store in ConversationMemoryManager.
5. Cross-user session_id isolation while preserving each user's own history.
6. Real RAG context, literacy grounding, drawdown formatting, and forecaster attribution.
7. No orphaned user turns on LLM error, no raw exception leakage, and safe malformed context handling.
"""

from typing import Dict, List, Optional

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.app import create_app
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService
from app.ml.assistant.memory import ConversationMemoryManager
from app.ml.assistant.service import NitiBotService


class RecordingGeminiAdapter:
    """Test double at the external LLM boundary that records prompts and can simulate failures."""

    def __init__(self, reply_text: str = "Grounded NitiBot answer.", error: Optional[Exception] = None) -> None:
        self.reply_text = reply_text
        self.error = error
        self.calls: List[Dict[str, object]] = []

    def generate(self, contents: List[Dict[str, str]], system_instruction: str) -> str:
        self.calls.append(
            {
                "contents": [dict(turn) for turn in contents],
                "system_instruction": system_instruction,
            }
        )
        if self.error is not None:
            raise self.error
        return self.reply_text


def _build_chat_app(tmp_path, bind_db, adapter=None, api_key: str = "test_api_key_123"):
    cache = ParquetMarketCache(cache_dir=tmp_path / "cache")
    market_svc = MarketDataService(provider=MockDataProvider(), cache=cache)
    nitibot_svc = NitiBotService(api_key=api_key, client_adapter=adapter)
    app = create_app(service=market_svc, nitibot_service=nitibot_svc)
    return bind_db(app), nitibot_svc


@pytest.mark.asyncio
async def test_post_chat_requires_authentication(tmp_path, bind_db):
    adapter = RecordingGeminiAdapter()
    configured_app, _ = _build_chat_app(tmp_path, bind_db, adapter=adapter, api_key="test_api_key_123")
    unconfigured_app, _ = _build_chat_app(tmp_path, bind_db, adapter=None, api_key="")

    for app in (configured_app, unconfigured_app):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            resp = await client.post(
                "/api/chat",
                json={"message": "What is my portfolio allocation?", "session_id": "anon-1"},
            )
        assert resp.status_code == 401

    assert len(adapter.calls) == 0


@pytest.mark.asyncio
async def test_post_chat_rate_limiting_per_user(tmp_path, bind_db, make_user):
    adapter = RecordingGeminiAdapter()
    app, _ = _build_chat_app(tmp_path, bind_db, adapter=adapter)
    _, user_a_headers = make_user("ratelimit-a@example.com")
    _, user_b_headers = make_user("ratelimit-b@example.com")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        for i in range(20):
            ok_resp = await client.post(
                "/api/chat",
                json={"message": f"Question {i}", "session_id": "rl-sess"},
                headers=user_a_headers,
            )
            assert ok_resp.status_code == 200

        limited_resp = await client.post(
            "/api/chat",
            json={"message": "Question 21", "session_id": "rl-sess"},
            headers=user_a_headers,
        )
        assert limited_resp.status_code == 429
        assert "Retry-After" in limited_resp.headers

        other_user_resp = await client.post(
            "/api/chat",
            json={"message": "Still allowed for user B", "session_id": "rl-sess"},
            headers=user_b_headers,
        )
        assert other_user_resp.status_code == 200


@pytest.mark.asyncio
async def test_post_chat_input_length_bounds(tmp_path, bind_db, auth_headers):
    adapter = RecordingGeminiAdapter()
    app, _ = _build_chat_app(tmp_path, bind_db, adapter=adapter)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        too_long_msg = await client.post(
            "/api/chat",
            json={"message": "x" * 25_001, "session_id": "bounds"},
            headers=auth_headers,
        )
        assert too_long_msg.status_code == 422

        too_long_sid = await client.post(
            "/api/chat",
            json={"message": "Valid question", "session_id": "s" * 129},
            headers=auth_headers,
        )
        assert too_long_sid.status_code == 422

        too_large_ctx = await client.post(
            "/api/chat",
            json={
                "message": "Valid question",
                "session_id": "bounds",
                "context": {"blob": "a" * 70_000},
            },
            headers=auth_headers,
        )
        assert too_large_ctx.status_code == 422


def test_conversation_memory_bounded_lru_eviction():
    manager = ConversationMemoryManager(max_turns=5, ttl_seconds=3600, max_sessions=3)
    manager.add_user_message("sess-0", "msg-0")
    manager.add_user_message("sess-1", "msg-1")
    manager.add_user_message("sess-2", "msg-2")
    # Touch sess-0 so sess-1 becomes the least recently used session
    assert len(manager.get_history("sess-0")) == 1
    manager.add_user_message("sess-3", "msg-3")

    assert len(manager._sessions) <= 3
    assert manager.get_history("sess-1") == []
    assert [sid for sid in ("sess-0", "sess-2", "sess-3") if manager.get_history(sid)] == [
        "sess-0",
        "sess-2",
        "sess-3",
    ]


@pytest.mark.asyncio
async def test_cross_user_session_isolation(tmp_path, bind_db, make_user):
    adapter = RecordingGeminiAdapter()
    app, _ = _build_chat_app(tmp_path, bind_db, adapter=adapter)
    _, user_a_headers = make_user("alice@example.com")
    _, user_b_headers = make_user("bob@example.com")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_a1 = await client.post(
            "/api/chat",
            json={
                "message": "My secret retirement goal is 5 crore",
                "session_id": "shared-session-42",
            },
            headers=user_a_headers,
        )
        assert resp_a1.status_code == 200
        assert resp_a1.json()["session_id"] == "shared-session-42"

        resp_b = await client.post(
            "/api/chat",
            json={
                "message": "What did I just tell you?",
                "session_id": "shared-session-42",
            },
            headers=user_b_headers,
        )
        assert resp_b.status_code == 200
        assert resp_b.json()["session_id"] == "shared-session-42"

        resp_a2 = await client.post(
            "/api/chat",
            json={
                "message": "Repeat my goal back to me",
                "session_id": "shared-session-42",
            },
            headers=user_a_headers,
        )
        assert resp_a2.status_code == 200

    assert len(adapter.calls) == 3
    bob_contents = adapter.calls[1]["contents"]
    assert len(bob_contents) == 1
    combined_bob_text = " ".join(turn["text"] for turn in bob_contents)
    assert "secret retirement goal" not in combined_bob_text
    assert "5 crore" not in combined_bob_text

    # Alice's own conversation history is still preserved
    alice_second_contents = adapter.calls[2]["contents"]
    assert len(alice_second_contents) == 3
    assert "5 crore" in alice_second_contents[0]["text"]


@pytest.mark.asyncio
async def test_rag_context_literacy_drawdown_and_forecaster_grounding(tmp_path, bind_db, auth_headers):
    adapter = RecordingGeminiAdapter()
    app, _ = _build_chat_app(tmp_path, bind_db, adapter=adapter)

    payload = {
        "message": "Explain Sharpe ratio for my basket",
        "session_id": "rag-sess-1",
        "context": {
            "regime": {
                "regime": "Low-Volatility Bull",
                "confidence": 0.88,
                "probabilities": {"bull": 0.88, "bear": 0.05, "sideways": 0.07},
                "as_of_date": "2026-12-15",
                "description": "Bull",
                "recommended_strategy": "Momentum",
            },
            "basket": {
                "basket_id": "basket_200k",
                "capital": 200000.0,
                "total_invested": 195000.0,
                "unallocated_cash": 5000.0,
                "horizon": "12M",
                "risk_persona": "Aggressive",
                "allocations": [
                    {
                        "symbol": "RELIANCE",
                        "name": "Reliance Industries",
                        "sector": "Energy",
                        "actual_weight": 0.5,
                        "shares": 30,
                        "current_price": 3000.0,
                        "growth_base_pct": 14.0,
                    }
                ],
                "growth_projections": {
                    "optimistic": {"expected_return_pct": 22.0, "projected_value": 244000.0, "projected_gain_rupees": 44000.0},
                    "base": {"expected_return_pct": 12.0, "projected_value": 224000.0, "projected_gain_rupees": 24000.0},
                    "pessimistic": {"expected_return_pct": -4.0, "projected_value": 192000.0, "projected_gain_rupees": -8000.0},
                    "max_stress_drawdown_pct": -7.5,
                    "max_stress_drawdown_rupees": -3750.0,
                },
            },
            "portfolio": {
                "name": "My Growth Goal",
                "current_value": 215000.0,
                "initial_capital": 200000.0,
                "cash": 5000.0,
                "total_pnl": 15000.0,
                "total_pnl_pct": 7.5,
            },
        },
    }

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post("/api/chat", json=payload, headers=auth_headers)

    assert resp.status_code == 200
    body = resp.json()
    assert "Financial Literacy Knowledge Base" in body["sources"]
    assert all("LightGBM Quantile Cones" not in src for src in body["sources"])

    prompt_text = adapter.calls[0]["contents"][-1]["text"]
    assert "200,000.00" in prompt_text
    assert "Aggressive" in prompt_text
    assert "12M" in prompt_text
    assert "215,000.00" in prompt_text
    assert "Sharpe Ratio" in prompt_text
    assert "-7.5% (-₹3,750.00)" in prompt_text
    assert "--7.5%" not in prompt_text
    assert "-₹-3,750.00" not in prompt_text


@pytest.mark.asyncio
async def test_llm_error_no_orphaned_turn_and_no_raw_exception(tmp_path, bind_db, make_user):
    secret_exc = RuntimeError(
        "Upstream SDK trace secret_token_xyz AIzaSyFakeKey123456789012345678901234567"
    )
    adapter = RecordingGeminiAdapter(error=secret_exc)
    app, nitibot_svc = _build_chat_app(tmp_path, bind_db, adapter=adapter)
    user_id, headers = make_user("err-user@example.com")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        fail_resp = await client.post(
            "/api/chat",
            json={"message": "First failing question", "session_id": "err-sess-1"},
            headers=headers,
        )
        assert fail_resp.status_code == 500
        detail = fail_resp.json()["detail"]
        assert "Upstream SDK trace" not in detail
        assert "secret_token_xyz" not in detail
        assert "AIza" not in detail

        assert nitibot_svc.memory_manager.get_history("err-sess-1") == []
        assert nitibot_svc.memory_manager.get_history(f"u:{len(user_id)}:{user_id}:err-sess-1") == []

        adapter.error = None
        ok_resp = await client.post(
            "/api/chat",
            json={"message": "Follow-up after error", "session_id": "err-sess-1"},
            headers=headers,
        )
        assert ok_resp.status_code == 200

    assert len(adapter.calls) == 2
    second_contents = adapter.calls[1]["contents"]
    assert len(second_contents) == 1
    assert [t["role"] for t in second_contents] == ["user"]
    assert "First failing question" not in second_contents[0]["text"]


@pytest.mark.asyncio
async def test_malformed_context_does_not_crash_chat(tmp_path, bind_db, auth_headers):
    adapter = RecordingGeminiAdapter()
    app, _ = _build_chat_app(tmp_path, bind_db, adapter=adapter)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/chat",
            json={
                "message": "Check my context",
                "session_id": "malformed-ctx-1",
                "context": {
                    "regime": {"confidence": "bad", "probabilities": "oops"},
                    "basket": {"capital": "not-a-number", "allocations": ["bad"]},
                    "portfolio": {"current_value": "bad"},
                },
            },
            headers=auth_headers,
        )
    assert resp.status_code == 200
