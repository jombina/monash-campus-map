"""Prepared /snap answer used when the vision call fails/times out."""


def snap_failure(trace: list, detail: str = "") -> dict:
    """No-position payload with guidance instead of a hard 5xx."""
    trace.append({"step": "fallback", "reason": "ilmu-unavailable", "detail": detail[:200]})
    return {
        "position": None,
        "candidates": [],
        "seen": None,
        "trace": trace,
        "message": "Photo recognition is temporarily unavailable. Try typing your "
                   "room code (e.g. 6-3-04) into find-room, or retake the photo "
                   "showing a door display.",
    }
