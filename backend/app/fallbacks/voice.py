"""Prepared voice answers used when ASR/TTS calls fail or time out.

ASR returns a prepared rojak question, TTS returns the reply text only.
"fallback": true is for logs only.
"""

import hashlib


FALLBACK_ASR_TEXT = "Hujan, how to go Library tak basah?"


def asr_failure(detail: str = "") -> dict:
    return {
        "text": FALLBACK_ASR_TEXT,
        "fallback": True,
        "message": "Prepared transcription.",
        "detail": detail[:200],
    }


FALLBACK_TTS_REPLY = ("Take the covered bridge on Level 3 to the Library, "
                      "2 min longer, you'll stay dry. Jom!")


def tts_failure_text(text: str) -> str:
    """Replacement text when synthesis failed; returned as text-only answer."""
    return FALLBACK_TTS_REPLY


def audio_cache_key(text: str, lang: str = "en") -> str:
    """Stable cache key for synthesized audio (includes language)."""
    return hashlib.sha256(f"{lang}|{text}".encode("utf-8")).hexdigest()[:24]
