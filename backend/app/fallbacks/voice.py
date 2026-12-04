"""Prepared voice answers used when ASR/TTS calls fail or time out."""

import hashlib


def asr_failure(detail: str = "") -> dict:
    return {
        "text": "",
        "error": "transcription-unavailable",
        "message": "Speech recognition is temporarily unavailable. Please type "
                   "your question instead.",
        "detail": detail[:200],
    }


def _fallback_text(text: str) -> str:
    """Short canned acknowledgement for TTS outages; keeps audio endpoints usable."""
    return ("Navigation voice is temporarily unavailable. "
            "Here is your text, repeated silently: " + text[:120])


def tts_failure_text(text: str) -> str:
    """Replacement text to synthesize/speak when original TTS failed."""
    return _fallback_text(text)


def audio_cache_key(text: str, lang: str = "en") -> str:
    """Stable cache key for synthesized audio (includes language)."""
    return hashlib.sha256(f"{lang}|{text}".encode("utf-8")).hexdigest()[:24]


def route_failure(origin: str, destination: str) -> dict:
    """Prepared walking guidance when route lookup is unavailable."""
    return {
        "origin": origin,
        "destination": destination,
        "steps": [{
            "step": 1,
            "instruction": f"Head from {origin} towards {destination} via the main "
                           "campus walkway; follow building signage.",
            "checkpoint": "main walkway",
            "arrived": False,
        }],
        "total_steps": 1,
        "fallback": True,
    }
