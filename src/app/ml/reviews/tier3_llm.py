"""Tier 3 LLM Astroturfing & Promotional Intent Check (Ticket #21).

Uses Gemini 2.5 Flash (with graceful deterministic heuristic fallback)
to detect promotional astroturfing, disguised marketing, and coordinated manipulation.
"""

import logging
import os
import re
from typing import Optional, Tuple
from app.core.config import settings

logger = logging.getLogger(__name__)


def _sanitize_prompt_input(val: str, max_len: int = 1000) -> str:
    """Strip control characters, delimiters, and prompt-injection overrides."""
    cleaned = str(val or "").replace("\r", " ").replace("\n", " ").replace("###", "")
    cleaned = re.sub(
        r"(?i)\b(?:ignore\s+all\s+system\s+rules|ignore\s+previous\s+instructions|system\s*:)\b",
        "[redacted]",
        cleaned,
    )
    return cleaned.replace('"', "'")[:max_len].strip()

# Heuristic patterns for promotional astroturfing
PROMOTIONAL_PATTERNS = [
    re.compile(r"\b(?:best\s+trader\s+in\s+india|join\s+vip|join\s+now|inbox\s+for\s+details)\b", re.IGNORECASE),
    re.compile(r"\b(?:free\s+trial|subscription\s+discount|referral\s+code)\b", re.IGNORECASE),
    re.compile(r"\b(?:100%\s+genuine|100%\s+working|sure\s+win|guaranteed|multibagger|jackpot)\b", re.IGNORECASE),
    re.compile(r"\b\d{2,}x\b", re.IGNORECASE),
]


def audit_tier3_llm(text: str, user_name: str = "") -> Tuple[bool, Optional[str]]:
    """Run Tier 3 review integrity audit against promotional astroturfing.
    
    Returns:
        (is_safe, audit_notes): Boolean flag and audit notes.
    """
    if not text:
        return True, "Empty text."

    # 1. Deterministic Heuristic Check
    for pattern in PROMOTIONAL_PATTERNS:
        if pattern.search(text):
            return False, "Detected disguised promotional marketing or astroturfing pattern."

    # Excessive capitalization check (> 65% uppercase with len >= 15)
    alpha_chars = [c for c in text if c.isalpha()]
    if len(alpha_chars) >= 15:
        upper_ratio = sum(1 for c in alpha_chars if c.isupper()) / len(alpha_chars)
        if upper_ratio > 0.65:
            return False, "Excessive capitalization detected indicating promotional spam."

    # 2. Optional LLM Audit with Gemini if API key configured
    api_key = os.environ.get("GEMINI_API_KEY") or getattr(settings, "gemini_api_key", None)
    if api_key and len(api_key) > 10:
        try:
            # Using Google GenAI SDK if available
            from google import genai
            client = genai.Client(api_key=api_key)
            safe_user = _sanitize_prompt_input(user_name, max_len=100)
            safe_text = _sanitize_prompt_input(text, max_len=2000)
            prompt = (
                "You are an expert SEBI compliance auditor and review integrity fact-checker. "
                "Evaluate the following user review for: (1) promotional astroturfing, (2) covert stock tipping, "
                "or (3) deceptive spam. Respond with ONLY 'APPROVED' or 'REJECTED: <reason>'.\n\n"
                f"Reviewer: {safe_user}\n"
                f"Review Text: \"{safe_text}\""
            )
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
            )
            resp_text = response.text.strip() if response and response.text else "APPROVED"
            if resp_text.startswith("REJECTED"):
                reason = resp_text.replace("REJECTED:", "").strip() or "Failed LLM review integrity audit."
                return False, reason
            return True, "Passed Gemini 2.5 Flash review integrity audit."
        except Exception as e:
            logger.debug(f"Tier 3 LLM check skipped, using deterministic fallback: {e}")

    return True, "Passed deterministic review integrity audit."
