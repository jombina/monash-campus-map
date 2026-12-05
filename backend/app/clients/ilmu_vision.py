"""ILMU vision call for the /snap position-inference feature."""

import time

from app import config
from app.clients import ilmu_chat

SNAP_PROMPT = """This photo was taken inside or around Monash University Malaysia Building 6A
(or the walkway to the Library). Identify WHERE the photographer is standing.
Read any visible room identifiers: door LCD displays show e.g. "Tutorial 6305 (42)",
wall signs show room codes like 6-3-04 or 6304. Any room NAME on a sign also counts as
a room identifier and goes in roomId, not only numeric codes — e.g. a sign reading
"AUDITORIUM 2" or "Aud 2" means roomId "Auditorium 2", and "Lecture Theatre 4108"
means roomId "Lecture Theatre 4108".
Also note landmarks: canteen/food stalls, lifts (blue "6" directory board), stairs,
toilets, water dispenser, Maybank, KK Mart (two separate shops), Monash EI Hub, O.W.L, prayer room,
auditorium, Library Learning Commons glass entrance.
How to recognise the places:
- Auditorium 2: glass double doors in a wooden frame, with large "AUDITORIUM 2" letters
  above them; tiered lecture-theatre seating inside.
- Canteen: food stall counters, menu boards, and rows of tables and chairs for eating.
- Library entrance: glass doors with "Library Learning Commons" signage.
  The Level 3 entrance is reached across the covered bridge from Building 6 — glass
  doors at the end of the bridge. The Level 1 entrance is the ground-floor entrance.
  For a library entrance, always fill "level" (1 or 3) using any clue such as the
  bridge or being on the ground floor.
Return ONLY JSON: {"roomId": "<room code, room name, or empty>", "landmark": "<one of canteen,
lift, stairs, toilets, water dispenser, maybank, kk mart, ei hub, owl, prayer room, auditorium, library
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
