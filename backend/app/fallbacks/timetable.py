"""Prepared /timetable answer for the sample timetable screenshot
(backend/app/fallbacks/sample_timetable.png, an Excel sheet of five
classes). Rooms are pinned to their MazeMap POIs, because the fuzzy room
matcher reads "6307" as 6308 and cannot place "Library L3".

Returned with "source": "prepared". Never used on ILMU failure: a failed
call is reported honestly as {"ok": false, ...} by the route.
"""

from app.data.loaders import ROOMS
from app.services import timetable_reader

# (unit, class, day, start, end, room as printed, MazeMap POI)
SAMPLE_WEEK = [
    ("FIT1045", "Lecture", "Monday", "14:00", "16:00", "Auditorium 2", 1000776049),
    ("FIT1045", "Study slot", "Monday", "16:00", "18:00", "Library L3", 1000774330),
    ("FIT1047", "Tutorial", "Tuesday", "08:00", "10:00", "6307", 1000776134),
    ("FIT1050", "Applied", "Wednesday", "10:00", "12:00", "6304", 1000776137),
    ("MAT1830", "Lecture", "Thursday", "13:00", "15:00", "4108", 1000773265),
]


def _placed(unit, kind, day, start, end, room, poi_id) -> dict:
    r = next(x for x in ROOMS if x.get("poiId") == poi_id)
    return {
        "unitCode": unit, "unitName": kind, "type": kind, "day": day,
        "startTime": start, "endTime": end, "room": room,
        "roomId": r["roomId"], "placeId": str(poi_id), "building": r["building"],
        "level": r["level"], "lat": r["lat"], "lng": r["lng"],
        "resolved": True, "needsPlace": False, "matchQuality": "exact",
    }


def prepared_timetable(trace: list | None = None) -> dict:
    """The sample timetable image's five classes, placed on campus."""
    if trace is None:
        trace = []
    trace.append({"step": "answer", "source": "prepared"})
    items, next_class, unresolved = timetable_reader.enrich(
        [_placed(*row) for row in SAMPLE_WEEK], trace, resolve=False)
    return {
        "items": items,
        "nextClass": next_class,
        "unresolved": unresolved,
        "unread": [],
        "trace": trace,
        "needsClarification": False,
        "clarification": None,
        "source": "prepared",
    }


def parse_timetable_text(text: str, trace: list) -> list:
    """Regex parse of pasted timetable text (local, no ILMU)."""
    items = timetable_reader.parse_timetable_text(text)
    if trace is not None and items:
        trace.append({"step": "extract", "parser": "regex", "items": len(items)})
    return items
