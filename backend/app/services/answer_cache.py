"""Caches behind /ask: finished answers and synthesized speech.

- answer cache: question -> reply payload, mirrored to a JSON file so a
  restart starts warm. 10-minute TTL: forecasts change on the scale of
  hours, and repeats inside that window cost no ILMU credit.
- audio cache: the reply text is synthesized once (speak=true only) and
  written to the shared audio cache dir; the audioUrl is per-request and
  never part of the cached answer.
"""

import json
import time
from urllib.parse import quote

from app.clients import ilmu_tts
from app.data import loaders
from app.fallbacks import voice as voice_fb

CACHE_FILE = loaders.BACKEND_DIR / "agent_cache.json"
_TTL_S = 600

_TTS_LANG = "en"


def get(question: str) -> dict | None:
    try:
        data = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    entry = data.get(question)
    if not isinstance(entry, dict) or not entry.get("reply"):
        return None
    if time.time() - entry.get("at", 0) > _TTL_S:
        return None
    return entry


def put(question: str, payload: dict) -> None:
    """Persist the answer for repeat questions. audioUrl is per-request and
    never cached — a speak=true request re-runs synthesis (disk-cached)."""
    if not question:
        return
    try:
        data = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        data = {}
    options = payload.get("options") or {}
    data[question] = {
        "at": time.time(),
        "reply": payload["reply"],
        "chosen": payload.get("chosen"),
        "fastest": options.get("fastest"),
        "covered": options.get("covered"),
        "weather": payload.get("weather"),
        "from": payload.get("from"),
        "to": payload.get("to"),
    }
    try:
        CACHE_FILE.write_text(json.dumps(data, indent=1), encoding="utf-8")
    except OSError:
        pass


def audio_url(reply: str) -> str | None:
    """Synthesize the reply (disk-cached per text) -> /api/audio URL."""
    key = voice_fb.audio_cache_key(reply, _TTS_LANG)
    path = loaders.AUDIO_CACHE_DIR / f"{key}.mp3"
    if not path.exists():
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(ilmu_tts.synthesize(reply, language=_TTS_LANG))
        except Exception:
            return None
    return f"/api/audio?text={quote(reply)}"
