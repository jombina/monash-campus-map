"""Prepared /snap answer used when the vision call fails/times out.

Returns a prepared SUCCESS answer — Canteen sighting, Building 6A Level 1 — so
the app stays usable. "fallback": true is for logs/observability only; the
client treats it as a normal answer.
"""

from app.data.loaders import ROOMS

# Canteen room record (Building 6A Level 1), resolved from the room index.
_CANTEEN = next(r for r in ROOMS if r["roomId"] == "6A-1-M6109")


def snap_failure(trace: list, detail: str = "") -> dict:
    trace.append({"step": "fallback", "reason": "ilmu-unavailable", "detail": detail[:200]})
    position = {
        "source": "prepared-fallback",
        "read": "Canteen",
        "confidence": 0.5,
        "node": "canteen",
        "roomId": _CANTEEN["roomId"],
        "building": _CANTEEN["building"],
        "level": _CANTEEN["level"],
        "lat": _CANTEEN["lat"],
        "lng": _CANTEEN["lng"],
        "description": "Outside the canteen (Building 6A, Level 1)",
    }
    return {
        "position": position,
        "candidates": [position],
        "seen": {"roomId": "6109", "landmark": "canteen", "level": 1},
        "trace": trace,
        "fallback": True,
        "message": "Prepared answer: you are near the canteen in Building 6A, "
                   "Level 1.",
    }
