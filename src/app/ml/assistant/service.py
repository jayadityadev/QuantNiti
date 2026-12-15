"""NitiBot RAG Portfolio Intelligence Service."""

import threading
import uuid
from typing import Any, Dict, List, Optional

from app.core.config import settings
from app.schemas.assistant import (
    ChatMessageRequest,
    ChatMessageResponse,
    ChatStatusResponse,
    RAGContextPayload,
)
from app.ml.assistant.context_builder import RAGContextBuilder
from app.ml.assistant.memory import ConversationMemoryManager
from app.ml.assistant.prompt import NITIBOT_SYSTEM_PROMPT
from app.ml.portfolio.service import GrowService
from app.ml.regime.service import RegimeService

# google-genai is a main dependency; the import is guarded so a broken install degrades to "unavailable"
try:
    from google import genai
    from google.genai import types
    HAS_GENAI = True
except ImportError:
    HAS_GENAI = False


class GeminiClientAdapter:
    """Default adapter communicating with Google Gemini via google-genai SDK."""

    def __init__(self, api_key: str, model_name: str = "gemini-2.5-flash") -> None:
        self.api_key = api_key
        self.model_name = model_name
        if not HAS_GENAI:
            raise ImportError(
                "google-genai SDK is not installed. Run `uv sync` to install the project's dependencies."
            )
        self.client = genai.Client(api_key=api_key)

    def generate(self, contents: List[Dict[str, str]], system_instruction: str) -> str:
        """Call Gemini generate_content with system instructions and chat history."""
        # Convert dictionary format to genai content structures or simple formatted text
        formatted_messages = []
        for msg in contents:
            formatted_messages.append(
                types.Content(
                    role=msg["role"],
                    parts=[types.Part.from_text(text=msg["text"])],
                )
            )

        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.2,
            max_output_tokens=1024,
        )

        response = self.client.models.generate_content(
            model=self.model_name,
            contents=formatted_messages,
            config=config,
        )
        return response.text or "I apologize, but I could not generate a response based on the current context."


class NitiBotService:
    """Core NitiBot service coordinating RAG context retrieval, memory, and Gemini API."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        model_name: str = "gemini-2.5-flash",
        context_builder: Optional[RAGContextBuilder] = None,
        memory_manager: Optional[ConversationMemoryManager] = None,
        client_adapter: Optional[Any] = None,
        regime_service: Optional[RegimeService] = None,
        grow_service: Optional[GrowService] = None,
    ) -> None:
        self.api_key = api_key if api_key is not None else settings.gemini_api_key
        self.model_name = model_name
        self.memory_manager = memory_manager or ConversationMemoryManager()
        # Chat requests run in the threadpool. A turn holds its session's lock (striped by
        # session id, so the set stays bounded), or two concurrent questions in one session
        # interleave in its history and each reply answers the other question.
        self._session_locks = [threading.Lock() for _ in range(64)]
        self.context_builder = context_builder or RAGContextBuilder(
            regime_service=regime_service,
            grow_service=grow_service,
        )

        # Initialize client adapter if available
        if client_adapter is not None:
            self.client_adapter = client_adapter
        elif self.api_key and HAS_GENAI:
            try:
                self.client_adapter = GeminiClientAdapter(api_key=self.api_key, model_name=self.model_name)
            except Exception:
                self.client_adapter = None
        else:
            self.client_adapter = None

    def is_available(self) -> bool:
        """Check if NitiBot can serve queries."""
        return bool(self.api_key and (self.client_adapter is not None or HAS_GENAI))

    def get_status(self) -> ChatStatusResponse:
        """Return operational status of NitiBot."""
        available = self.is_available()
        msg = None
        if not self.api_key:
            msg = "GEMINI_API_KEY is not configured in the server environment. NitiBot is disabled."
        elif not HAS_GENAI and self.client_adapter is None:
            msg = "google-genai SDK is not installed in the Python environment."

        return ChatStatusResponse(
            available=available,
            model=self.model_name,
            message=msg,
        )

    def chat(self, request: ChatMessageRequest, user_id: Optional[str] = None) -> ChatMessageResponse:
        """Process a user question with RAG grounding and Gemini reasoning."""
        if not self.is_available():
            raise RuntimeError(
                "NitiBot is currently unavailable because GEMINI_API_KEY is not configured or google-genai is missing."
            )

        session_id = request.session_id or str(uuid.uuid4())
        if user_id is not None:
            storage_key = f"u:{len(user_id)}:{user_id}:{session_id}"
        else:
            if session_id.startswith("u:"):
                raise ValueError("Anonymous session_id cannot use reserved 'u:' namespace.")
            storage_key = session_id
        with self._session_locks[hash(storage_key) % len(self._session_locks)]:
            return self._answer(request, session_id, storage_key)

    def _answer(
        self,
        request: ChatMessageRequest,
        session_id: str,
        storage_key: str,
    ) -> ChatMessageResponse:
        """One chat turn; the caller holds the session's lock."""
        # 1. Retrieve RAG grounding data (inject message for literacy card matching)
        merged_context: Dict[str, Any] = dict(request.context) if isinstance(request.context, dict) else {}
        if not merged_context.get("query") and not merged_context.get("message"):
            merged_context["message"] = request.message

        rag_payload: RAGContextPayload = self.context_builder.build_context(
            user_context=merged_context
        )

        # 2. Assemble prompt contents with prior history + current grounded query (do not mutate memory yet)
        prior_history = self.memory_manager.get_formatted_history(storage_key)
        grounded_user_text = (
            f"### RETRIEVED REAL-TIME QUANTNITI CONTEXT:\n"
            f"{rag_payload.grounding_text}\n\n"
            f"### USER QUERY:\n{request.message}"
        )
        augmented_history: List[Dict[str, str]] = list(prior_history) + [
            {"role": "user", "text": grounded_user_text}
        ]

        # 3. Generate response via Gemini
        if self.client_adapter is None and self.api_key and HAS_GENAI:
            self.client_adapter = GeminiClientAdapter(api_key=self.api_key, model_name=self.model_name)

        reply_text = self.client_adapter.generate(
            contents=augmented_history,
            system_instruction=NITIBOT_SYSTEM_PROMPT,
        )

        # 4. Persist both turns only after LLM generation succeeds (no orphaned user turns on error)
        self.memory_manager.add_user_message(storage_key, request.message)
        self.memory_manager.add_assistant_message(storage_key, reply_text)

        return ChatMessageResponse(
            reply=reply_text,
            sources=rag_payload.sources,
            session_id=session_id,
        )
