"""Prepared timetable answer used when the ILMU extraction call fails/times out."""

from app.services import timetable_reader


def timetable_failure(trace: list, detail: str = "") -> dict:
    """Empty-but-valid timetable payload so the frontend can still render."""
    trace.append({"step": "fallback", "reason": "ilmu-unavailable", "detail": detail[:200]})
    return {
        "items": [],
        "nextClass": None,
        "unresolved": [],
        "trace": trace,
        "needsClarification": False,
        "clarification": None,
        "message": "Class extraction is temporarily unavailable. "
                   "You can enter your timetable as text instead, e.g. "
                   "'FIT1045 Tutorial 6-3-04 Thu 14:00-16:00'.",
    }


def text_regex_fallback(text: str, trace: list) -> list:
    """Regex parse of timetable text when the chat model returns nothing."""
    items = timetable_reader.parse_timetable_text(text)
    trace.append({"step": "fallback", "parser": "regex", "items": len(items)})
    return items
