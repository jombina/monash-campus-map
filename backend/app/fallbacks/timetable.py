"""Prepared /timetable answer used when the ILMU extraction call fails/times out.

Returns a prepared sample week (including a class in 6307). "fallback": true is
for logs only.
"""

from app.services import timetable_reader

SAMPLE_WEEK = [
    {"unitCode": "FIT1045", "unitName": "Introduction to Programming",
     "room": "6307", "day": "Monday", "startTime": "09:00", "endTime": "11:00",
     "type": "Tutorial"},
    {"unitCode": "FIT1050", "unitName": "Foundations of Data Science",
     "room": "6-3-04", "day": "Tuesday", "startTime": "14:00", "endTime": "16:00",
     "type": "Tutorial"},
    {"unitCode": "MTH2010", "unitName": "Multivariable Calculus",
     "room": "LD31", "day": "Wednesday", "startTime": "10:00", "endTime": "12:00",
     "type": "Lecture"},
    {"unitCode": "FIT1047", "unitName": "Introduction to Computers and Networks",
     "room": "6117A", "day": "Thursday", "startTime": "09:00", "endTime": "11:00",
     "type": "Laboratory"},
    {"unitCode": "FIT2096", "unitName": "Game Design Fundamentals",
     "room": "6591", "day": "Friday", "startTime": "15:00", "endTime": "17:00",
     "type": "Workshop"},
]


def timetable_failure(trace: list, detail: str = "") -> dict:
    """Prepared sample week so the frontend can still render a timetable."""
    trace.append({"step": "fallback", "reason": "ilmu-unavailable", "detail": detail[:200]})
    items, next_class, unresolved = timetable_reader.enrich(
        [dict(it) for it in SAMPLE_WEEK], trace)
    return {
        "items": items,
        "nextClass": next_class,
        "unresolved": unresolved,
        "trace": trace,
        "needsClarification": False,
        "clarification": None,
        "fallback": True,
        "message": "Prepared sample timetable with a Monday tutorial in 6307.",
    }


def text_regex_fallback(text: str, trace: list) -> list:
    """Regex parse of timetable text when the chat model returns nothing."""
    items = timetable_reader.parse_timetable_text(text)
    trace.append({"step": "fallback", "parser": "regex", "items": len(items)})
    return items
