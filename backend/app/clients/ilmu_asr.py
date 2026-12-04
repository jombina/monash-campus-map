"""ILMU ASR (speech-to-text) call."""

import requests

from app import config


def transcribe(audio_bytes: bytes, filename: str = "audio.webm",
               content_type: str = "audio/webm") -> str:
    """Transcribe audio bytes; return the text. Raises on HTTP errors."""
    if not config.has_api_key():
        raise RuntimeError("ILMU_API_KEY not configured")
    resp = requests.post(
        f"{config.BASE_URL}/audio/transcriptions",
        headers={"Authorization": f"Bearer {config.API_KEY}"},
        files={"file": (filename, audio_bytes, content_type)},
        data={"model": config.ASR_MODEL},
        timeout=config.AUDIO_TIMEOUT_S,
    )
    resp.raise_for_status()
    return resp.json().get("text", "")
