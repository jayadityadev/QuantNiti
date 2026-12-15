"""NitiBot RAG Portfolio Intelligence conversational API endpoints."""

import logging
import re

from fastapi import APIRouter, HTTPException, status

from app.api.deps import CurrentUserDep, NitiBotServiceDep
from app.auth.ratelimit import CHAT_BY_USER
from app.schemas.assistant import ChatMessageRequest, ChatMessageResponse, ChatStatusResponse

logger = logging.getLogger("quantniti.chat")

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
    current_user: CurrentUserDep,
) -> ChatMessageResponse:
    CHAT_BY_USER.check(current_user.id)

    if not service.is_available():
        status_info = service.get_status()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=status_info.message or "GEMINI_API_KEY is not configured in the environment.",
        )

    try:
        return service.chat(payload, user_id=current_user.id)
    except HTTPException:
        raise
    except Exception as exc:
        err_msg = str(exc)
        api_key = getattr(service, "api_key", None)
        if api_key and api_key in err_msg:
            err_msg = err_msg.replace(api_key, "[REDACTED]")
        err_msg = re.sub(r"AIza[0-9A-Za-z\-_]{35}", "[REDACTED]", err_msg)
        err_msg = re.sub(r"key=[^&\s]+", "key=[REDACTED]", err_msg)
        logger.exception("NitiBot chat failure for user %s: %s", current_user.id, err_msg)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to generate a NitiBot response right now. Please try again later.",
        )
