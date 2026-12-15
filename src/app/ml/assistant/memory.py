"""Session-scoped conversation memory for NitiBot."""

from collections import OrderedDict
import threading
import time
from dataclasses import dataclass, field
from typing import Dict, List


@dataclass
class MessageTurn:
    role: str  # "user" or "assistant"
    content: str
    timestamp: float = field(default_factory=time.time)


class ConversationMemoryManager:
    """Manages session-scoped conversation history with sliding window, TTL, and bounded LRU eviction."""

    def __init__(self, max_turns: int = 10, ttl_seconds: int = 3600 * 2, max_sessions: int = 1000) -> None:
        self.max_turns = max_turns
        self.ttl_seconds = ttl_seconds
        self.max_sessions = max(1, max_sessions)
        # session_id -> list of MessageTurn (ordered by recency for O(1) LRU eviction)
        self._sessions: OrderedDict[str, List[MessageTurn]] = OrderedDict()
        # session_id -> last_activity_timestamp
        self._last_accessed: dict[str, float] = {}
        # Shared by every chat request in the threadpool; the expiry sweep iterates the dicts.
        self._lock = threading.RLock()

    def _cleanup_expired(self) -> None:
        now = time.time()
        expired_sessions = [
            sid for sid, last_time in self._last_accessed.items()
            if now - last_time > self.ttl_seconds
        ]
        for sid in expired_sessions:
            self._sessions.pop(sid, None)
            self._last_accessed.pop(sid, None)

    def _ensure_session_slot(self, session_id: str) -> None:
        if session_id in self._sessions:
            self._sessions.move_to_end(session_id)
            return
        while len(self._sessions) >= self.max_sessions:
            oldest_sid, _ = self._sessions.popitem(last=False)
            self._last_accessed.pop(oldest_sid, None)
        self._sessions[session_id] = []

    def add_user_message(self, session_id: str, content: str) -> None:
        with self._lock:
            self._cleanup_expired()
            self._ensure_session_slot(session_id)
            self._sessions[session_id].append(MessageTurn(role="user", content=content))
            self._last_accessed[session_id] = time.time()
            self._enforce_window(session_id)

    def add_assistant_message(self, session_id: str, content: str) -> None:
        with self._lock:
            self._cleanup_expired()
            self._ensure_session_slot(session_id)
            self._sessions[session_id].append(MessageTurn(role="assistant", content=content))
            self._last_accessed[session_id] = time.time()
            self._enforce_window(session_id)

    def _enforce_window(self, session_id: str) -> None:
        # Each turn consists of up to 2 messages (user + assistant)
        max_messages = self.max_turns * 2
        history = self._sessions.get(session_id, [])
        if len(history) > max_messages:
            self._sessions[session_id] = history[-max_messages:]

    def get_history(self, session_id: str) -> List[MessageTurn]:
        with self._lock:
            self._cleanup_expired()
            if session_id in self._sessions:
                self._sessions.move_to_end(session_id)
                self._last_accessed[session_id] = time.time()
                return list(self._sessions[session_id])
            return []

    def clear_session(self, session_id: str) -> None:
        with self._lock:
            self._sessions.pop(session_id, None)
            self._last_accessed.pop(session_id, None)

    def get_formatted_history(self, session_id: str) -> List[Dict[str, str]]:
        """Format history for Gemini API contents structure (role 'user' and 'model')."""
        history = self.get_history(session_id)
        formatted: List[Dict[str, str]] = []
        for turn in history:
            role = "model" if turn.role == "assistant" else "user"
            formatted.append({"role": role, "text": turn.content})
        return formatted
