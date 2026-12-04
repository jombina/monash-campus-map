"""ILMU vision call for the /snap position-inference feature."""

import time

from app import config
from app.clients import ilmu_chat

SNAP_PROMPT = """This photo was taken inside or around Monash University Malaysia Building 6A
(or the walkway to the Library). Identify WHERE the photographer is standing.
Read any visible room identifiers: door LCD displays show e.g. "Tutorial 6305 (42)",
wall signs show room codes like 6-3-04 or 6304.
Also note landmarks: canteen/food stalls, lifts (blue "6" directory board), stairs,
toilets, water dispenser, Maybank/kkmart, Monash EI Hub, O.W.L, prayer room,
Library Learning Commons glass entrance.
Return ONLY JSON: {"roomId": "<room code or empty>", "landmark": "<one of canteen,
lift, stairs, toilets, water dispenser, maybank, ei hub, owl, prayer room, library
entrance, corridor, or empty>", "level": <1|2|3|null>, "clues": "<what you read>"}"""


def identify_location(image_b64: str, trace: list | None = None) -> dict | None:
    """Send a campus photo to the vision model; return the parsed JSON object."""
    t0 = time.time()
    raw = ilmu_chat.chat_vision(
        SNAP_PROMPT, image_b64, max_tokens=500, trace=trace, step="snap")
    seen = ilmu_chat.extract_json_object(raw)
    if trace is not None:
        trace.append({"step": "snap", "model": config.VISION_MODEL,
                      "ms": round((time.time() - t0) * 1000),
                      "output_preview": raw[:400]})
    return seen
