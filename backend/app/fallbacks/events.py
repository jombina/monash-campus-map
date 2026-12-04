"""Prepared events answer used when the ILMU extraction call fails/times out."""


def event_failure(trace: list, detail: str = "") -> dict:
    """Empty-but-valid event payload so the frontend can still render."""
    trace.append({"step": "fallback", "reason": "ilmu-unavailable", "detail": detail[:200]})
    return {
        "items": [],
        "unresolved": [],
        "trace": trace,
        "saved": 0,
        "needsClarification": False,
        "clarification": None,
        "message": "Event extraction is temporarily unavailable. Please try again "
                   "or browse saved events below.",
    }
