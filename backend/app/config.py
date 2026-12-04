"""Environment configuration. Read from env only — never from committed files."""

import os

API_KEY = os.environ.get("ILMU_API_KEY", "")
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


def has_api_key() -> bool:
    return bool(API_KEY)
