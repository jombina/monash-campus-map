"""ILMU TTS (text-to-speech) call."""

from app import config
from app.clients import ilmu_keys


def synthesize(text: str, voice: str = "voice_1", language: str = "en",
               speed: float = 1.0, response_format: str = "mp3") -> bytes:
    """Synthesize speech; return raw audio bytes. Raises on HTTP errors."""
    if not config.has_api_key():
        raise RuntimeError("ILMU_API_KEY not configured")
    payload = {
        "model": config.TTS_MODEL,
        "input": text,
        "voice": voice,
        "language": language,
        "speed": speed,
        "response_format": response_format,
    }
    resp = ilmu_keys.post(
        f"{config.BASE_URL}/audio/speech",
        headers={"Content-Type": "application/json"},
        json=payload,
        timeout=config.AUDIO_TIMEOUT_S,
    )
    resp.raise_for_status()
    return resp.content
