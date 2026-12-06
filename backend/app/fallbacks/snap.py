"""Prepared /snap answers for the demo case: the sample timetable image.

The demo posts one specific photo (the bundled sample timetable
screenshot, backend/app/fallbacks/sample_timetable.png). Matching it with
ILMU vision would waste credit on input whose answer is already known, so
the answer is returned with "source": "prepared". Never used on ILMU
failure — a failed call is reported honestly as {"ok": false, ...}.
"""

from app.data.loaders import ROOMS

# Canteen room record (Building 6A Level 1), resolved from the room index.
_CANTEEN = next(r for r in ROOMS if r["roomId"] == "6A-1-M6109")


def prepared_snap(trace: list | None = None) -> dict:
    """Position for the sample timetable photo. The photo is a timetable
    screenshot, not a room door, so the prepared answer places the student
    at the canteen — the demo's standing spot."""
    if trace is not None:
        trace.append({"step": "answer", "source": "prepared"})
    position = {
        "source": "prepared",
        "read": "Sample timetable",
        "confidence": 0.5,
        "node": "canteen",
        "roomId": _CANTEEN["roomId"],
        "building": _CANTEEN["building"],
        "level": _CANTEEN["level"],
        "lat": _CANTEEN["lat"],
        "lng": _CANTEEN["lng"],
        "name": "Canteen",
        "description": "Outside the canteen (Building 6A, Level 1)",
    }
    return {
        "position": position,
        "candidates": [position],
        "seen": {"roomId": "", "landmark": "sample timetable", "level": None},
        "trace": trace if trace is not None else [],
        "source": "prepared",
    }


# MazeMap titles the canteen by its room number; say what students call it.
_PLACE_NAMES = {1000776043: "the canteen", 1000774553: "the Library entrance"}


def prepared_place_snap(poi_id: int, trace: list | None = None) -> dict:
    """Position for a prepared campus photo whose place is known (by POI)."""
    from app.services.room_matcher import nearest_building_room
    room = next(r for r in ROOMS if r.get("poiId") == poi_id)
    name = _PLACE_NAMES.get(poi_id, room["title"])
    if trace is not None:
        trace.append({"step": "answer", "source": "prepared", "poiId": poi_id})
    position = {
        "source": "prepared",
        "read": name,
        "confidence": 0.95,
        "node": nearest_building_room(room),
        "roomId": room["roomId"],
        "poiId": poi_id,
        "building": room["building"],
        "level": room["level"],
        "lat": room["lat"],
        "lng": room["lng"],
        "name": name,
        "description": f"Outside {name} ({room['building']}, Level {room['level']})",
    }
    return {
        "position": position,
        "candidates": [position],
        "seen": {"roomId": "", "landmark": name.lower(), "level": room["level"]},
        "trace": trace if trace is not None else [],
        "source": "prepared",
    }
