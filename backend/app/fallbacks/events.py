"""/event answers that skip ILMU.

- prepared_poster: the sample NVIDIA workshop poster (sample_poster.png),
  matched by hash. Values are what ILMU read from it on 6 Dec 2026; the
  poster has no year and both dates are in October 2026, so the events
  are in the past and the app lists them as such.
- event_failure: ILMU failed; honest {"ok": false}, never a made-up event.
"""

SAMPLE_POSTER_EVENTS = [
    {"eventName": "NVIDIA Workshop", "venue": "Auditorium 2", "date": "2026-10-08",
     "time": "12:00", "endTime": "16:00", "organizer": "Monash Analytics Club x NVIDIA"},
    {"eventName": "NVIDIA Workshop", "venue": "ALC 6103", "date": "2026-10-09",
     "time": "10:30", "endTime": "14:30", "organizer": "Monash Analytics Club x NVIDIA"},
]


def prepared_poster(trace: list) -> list:
    """The sample poster's two sessions (venues still to be resolved)."""
    trace.append({"step": "answer", "source": "prepared", "photo": "sample-poster"})
    return [dict(e) for e in SAMPLE_POSTER_EVENTS]


def event_failure(trace: list, detail: str = "") -> dict:
    """Honest failure: HTTP 200, ok=false, no fabricated event."""
    trace.append({"step": "fallback", "reason": "ilmu-unavailable", "detail": detail[:200]})
    return {
        "ok": False,
        "message": "Couldn't read that poster",
        "trace": trace,
    }
