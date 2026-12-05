"""Prepared /event answer used when the ILMU extraction call fails/times out.

Returns {"ok": false, "message": "Couldn't read that poster"} — never a made-up
sample event. The failure detail stays server-side (trace/log only).
"""


def event_failure(trace: list, detail: str = "") -> dict:
    """Honest failure: HTTP 200, ok=false, no fabricated event."""
    trace.append({"step": "fallback", "reason": "ilmu-unavailable", "detail": detail[:200]})
    return {
        "ok": False,
        "message": "Couldn't read that poster",
        "trace": trace,
    }
