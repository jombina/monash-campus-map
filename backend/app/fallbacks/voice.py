"""Prepared voice answers.

ASR/TTS have no prepared case: their input (audio, arbitrary text) can
only be answered by a real ILMU call, and failures are reported honestly
({"ok": false, ...}) by the route. The prepared demo question reaches
/ask instead (text, or audio transcribed first) and is matched there.
Only the audio cache key helper remains.
"""

import hashlib


def audio_cache_key(text: str, lang: str = "en") -> str:
    """Stable cache key for synthesized audio (includes language)."""
    return hashlib.sha256(f"{lang}|{text}".encode("utf-8")).hexdigest()[:24]
