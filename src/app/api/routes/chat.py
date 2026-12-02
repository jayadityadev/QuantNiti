"""NitiBot RAG Portfolio Intelligence conversational API endpoints."""

from fastapi import APIRouter, HTTPException, status

from app.api.deps import NitiBotServiceDep
from app.core.models import (
    ChatMessageRequest,
    ChatMessageResponse,
    ChatStatusResponse,
)

router = APIRouter(tags=["NitiBot RAG Assistant"])


@router.get(
    "/chat/status",
    response_model=ChatStatusResponse,
    summary="Check NitiBot AI Assistant operational status",
    description="Returns whether Gemini API key is configured and NitiBot can answer queries.",
)
def get_chat_status(service: NitiBotServiceDep) -> ChatStatusResponse:
    return service.get_status()


@router.post(
    "/chat",
    response_model=ChatMessageResponse,
    summary="Ask NitiBot a question with real-time RAG portfolio grounding",
    description="Grounded in live QuantNiti data (regime, basket, growth quantiles, trust card, backtest).",
)
def post_chat_message(
    payload: ChatMessageRequest,
    service: NitiBotServiceDep,
) -> ChatMessageResponse:
    if not service.is_available():
        status_info = service.get_status()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=status_info.message or "GEMINI_API_KEY is not configured in the environment.",
        )

    try:
        return service.chat(payload)
    except Exception as exc:
        err_msg = str(exc)
        api_key = getattr(service, "api_key", None)
        if api_key and api_key in err_msg:
            err_msg = err_msg.replace(api_key, "[REDACTED]")
        import re
        err_msg = re.sub(r"AIza[0-9A-Za-z\-_]{35}", "[REDACTED]", err_msg)
        err_msg = re.sub(r"key=[^&\s]+", "key=[REDACTED]", err_msg)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error generating NitiBot response: {err_msg}",
        )
