"""Prepared /event answer used when the ILMU extraction call fails/times out.

Returns one prepared sample event in Building 6 (rain-safe venue).
"fallback": true is for logs only.
"""

import datetime as dt

from app.data import loaders
from app.services import event_reader


def _next_friday() -> str:
    today = dt.date.today()
    delta = (4 - today.weekday()) % 7 or 7      # next Friday (always future)
    return (today + dt.timedelta(days=delta)).isoformat()


SAMPLE_EVENT = {
    "eventName": "Monash Gamers Club Meetup",
    "venue": "6307",
    "date": _next_friday(),
    "time": "19:00",
    "organizer": "MUSA Club",
}


def event_failure(trace: list, detail: str = "") -> dict:
    """Prepared sample event so the frontend can still render."""
    trace.append({"step": "fallback", "reason": "ilmu-unavailable", "detail": detail[:200]})
    items = [event_reader._normalize(dict(SAMPLE_EVENT))]
    unresolved = event_reader.resolve_venues(items, trace)
    saved = len(loaders.load_events())  # a prepared sample is never stored
    return {
        "items": items,
        "unresolved": unresolved,
        "trace": trace,
        "saved": saved,
        "needsClarification": False,
        "clarification": None,
        "fallback": True,
        "message": "Prepared sample event in Building 6.",
    }
