"""Environment configuration. Read from env only — never from committed files.

A backend/.env file (gitignored) is loaded first via python-dotenv so local
development doesn't need exported env vars; real environment variables still
win over .env values.
"""

import os

from dotenv import load_dotenv

# Load backend/.env if present; existing env vars are NOT overridden.
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

API_KEY = os.environ.get("ILMU_API_KEY", "")
# Teammate key used when the first one runs out of credit or is refused.
API_KEY_2 = os.environ.get("ILMU_API_KEY_2", "")
BASE_URL = os.environ.get("ILMU_BASE_URL", "https://api.ilmu.ai/v1")

VISION_MODEL = "ilmu-vision-v1.3"
CHAT_MODEL = "ilmu-v3.1"
ASR_MODEL = "ilmu-asr-v4.2"
TTS_MODEL = "ilmu-tts-v2.1"
EMBED_MODEL = "bge-m3"
RERANK_MODEL = "bge-reranker"

# Seconds before an ILMU call is treated as timed out and the fallback kicks in.
CHAT_TIMEOUT_S = 45
AUDIO_TIMEOUT_S = 120
EMBED_TIMEOUT_S = 60

# MazeMap routing API (indoor walking paths, campus 415).
MAZEMAP_CAMPUS_ID = 415
MAZEMAP_TIMEOUT_S = 10


def api_keys() -> list[str]:
    return [k for k in (API_KEY, API_KEY_2) if k]


def has_api_key() -> bool:
    return bool(api_keys())


# Usage log (User mode). Read at call time so tests and deploys can switch
# between Supabase and the local JSONL file without a restart.
def supabase_settings() -> tuple[str, str] | None:
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_KEY", "")
    return (url, key) if url and key else None


def usage_log_path() -> str:
    return os.environ.get(
        "USAGE_LOG_PATH", os.path.join(os.path.dirname(__file__), "..", "usage_events.jsonl"))
