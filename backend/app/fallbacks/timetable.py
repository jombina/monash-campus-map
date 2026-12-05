"""Prepared /timetable answers for the demo cases.

The demo posts one of two inputs whose answer is already known:
- the bundled sample timetable screenshot
  (backend/app/fallbacks/sample_timetable.png) — same classes as the
  matching pasted text below;
- the pasted text the frontend demo uses:
  "FIT1045 Lecture Monday 11:00-13:00 6307\nFIT1050 Tutorial Tuesday 14:00-16:00 6304".

Returned with "source": "prepared". Never used on ILMU failure — a failed
call is reported honestly as {"ok": false, ...} by the route.
"""

from app.services import timetable_reader

SAMPLE_WEEK = [
    {"unitCode": "FIT1045", "unitName": "Lecture",
     "room": "6307", "day": "Monday", "startTime": "11:00", "endTime": "13:00",
     "type": "Lecture"},
    {"unitCode": "FIT1050", "unitName": "Tutorial",
     "room": "6304", "day": "Tuesday", "startTime": "14:00", "endTime": "16:00",
     "type": "Tutorial"},
]


def prepared_timetable(trace: list | None = None) -> dict:
    """The sample timetable image's two classes, resolved to rooms."""
    if trace is not None:
        trace.append({"step": "answer", "source": "prepared"})
    items, next_class, unresolved = timetable_reader.enrich(
        [dict(it) for it in SAMPLE_WEEK], trace)
    return {
        "items": items,
        "nextClass": next_class,
        "unresolved": unresolved,
        "unread": [],
        "trace": trace if trace is not None else [],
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
