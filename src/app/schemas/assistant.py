"""NitiBot assistant schemas."""

import json
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator

MAX_MESSAGE_LENGTH = 25_000
MAX_SESSION_ID_LENGTH = 128
MAX_CONTEXT_BYTES = 65_536


class ChatMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, description="Natural language user query")
    context: Optional[Dict[str, Any]] = Field(default=None, description="Optional active client-side session context")
    session_id: Optional[str] = Field(default=None, description="Client session identifier for conversation memory")

    @field_validator("message")
    @classmethod
    def _validate_message_length(cls, value: str) -> str:
        if len(value) > MAX_MESSAGE_LENGTH:
            raise ValueError(f"message must be at most {MAX_MESSAGE_LENGTH} characters.")
        return value

    @field_validator("session_id")
    @classmethod
    def _validate_session_id_length(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and len(value) > MAX_SESSION_ID_LENGTH:
            raise ValueError(f"session_id must be at most {MAX_SESSION_ID_LENGTH} characters.")
        return value

    @field_validator("context")
    @classmethod
    def _validate_context_size(cls, value: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        if value is not None:
            try:
                encoded_len = len(json.dumps(value, default=str).encode("utf-8"))
            except (TypeError, ValueError) as exc:
                raise ValueError("context must be JSON-serializable.") from exc
            if encoded_len > MAX_CONTEXT_BYTES:
                raise ValueError(f"context must be at most {MAX_CONTEXT_BYTES} bytes.")
        return value


class ChatMessageResponse(BaseModel):
    reply: str
    sources: List[str] = Field(default_factory=list)
    session_id: str


class ChatStatusResponse(BaseModel):
    available: bool
    model: str = "gemini-2.5-flash"
    message: Optional[str] = None


class RAGContextPayload(BaseModel):
    grounding_text: str
    sources: List[str]
    metadata: Dict[str, Any] = Field(default_factory=dict)
