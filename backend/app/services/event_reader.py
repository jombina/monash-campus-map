"""Event extraction from posters/text, venue resolution, and the events store."""

import datetime as dt
import json
import re

from app.clients import ilmu_chat
from app.data import loaders
from app.services import room_matcher

EVENT_PROMPT = """You are reading a university event poster, flyer, WhatsApp message,
Instagram caption or announcement text.
Extract EVERY event as a JSON array. Each item:
{"eventName": "Gaming Night", "venue": "6-3-04", "date": "2026-12-10",
 "time": "19:00", "organizer": "MUSA Club"}
Rules:
- Copy text VERBATIM; never invent details.
- venue is the room/building token (e.g. "6-3-04", "6304", "LD31", "Building 7 Atrium").
  If it says Zoom/online, set venue to "Online".
- date in YYYY-MM-DD when the poster shows a full date; if only "Friday" or
  "Dec 12", resolve to the next such date given today's date: {today}.
- time 24h HH:MM; "7pm" -> "19:00". Use "" if not shown.
- organizer "" if not shown.
Return ONLY the JSON array, no prose."""

EVENT_REQUIRED = ["eventName", "venue", "date", "time"]
EVENT_LABELS = {"eventName": "event name", "venue": "venue", "date": "date",
                "time": "time", "organizer": "organizer"}


def _normalize(a: dict) -> dict:
    return {
        "eventName": str(a.get("eventName", "")).strip(),
        "venue": str(a.get("venue", "")).strip(),
        "date": str(a.get("date", "")).strip(),
        "time": str(a.get("time", "")).strip(),
        "organizer": str(a.get("organizer", "")).strip(),
    }


def extract_from_image(image_b64: str, trace: list) -> list:
    today = dt.date.today().isoformat()
    prompt = EVENT_PROMPT.replace("{today}", today)
    raw = ilmu_chat.chat_vision(prompt, image_b64, trace=trace, step="extract")
    return [_normalize(a) for a in ilmu_chat.extract_json_array(raw)]


def extract_from_text(text: str, trace: list) -> list:
    today = dt.date.today().isoformat()
    prompt = EVENT_PROMPT.replace("{today}", today)
    raw = ilmu_chat.chat(prompt + f"\n\nEvent text:\n{text}", trace=trace, step="extract")
    return [_normalize(a) for a in ilmu_chat.extract_json_array(raw)]


def merge_followup(draft_items: list, follow_up: str, trace: list) -> list:
    """Apply the student's clarification answer to an event draft."""
    missing_ctx = [f for it in draft_items for f in EVENT_REQUIRED if not it.get(f)]
    merge_prompt = (f"{EVENT_PROMPT.replace('{today}', dt.date.today().isoformat())}\n\n"
                    f"Events were extracted but these fields "
                    f"are missing: {', '.join(missing_ctx) or 'none'}.\n"
                    f"Current draft: {json.dumps(draft_items)}\n"
                    f"The student answered: \"{follow_up}\"\n"
                    f"Return the COMPLETE corrected JSON array. ONLY the JSON array.")
    merged = [_normalize(a) for a in
              ilmu_chat.extract_json_array(ilmu_chat.chat(merge_prompt, trace=trace, step="merge"))]
    return merged or draft_items


def resolve_venues(items: list, trace: list) -> list:
    """Resolve each event's venue -> room record; returns unresolved venue list."""
    unresolved = []
    for it in items:
        room, _score, quality, alts = room_matcher.find_room(it["venue"])
        it["resolved"] = room is not None
        if room:
            it["roomId"] = room["roomId"]
            it["building"] = room["building"]
            it["level"] = room["level"]
            it["lat"] = room["lat"]
            it["lng"] = room["lng"]
            it["matchQuality"] = quality
            if alts:
                it["alternatives"] = alts
            trace.append({"step": "findRoom", "args": {"code": it["venue"]},
                          "result": {"roomId": room["roomId"], "quality": quality}})
        else:
            unresolved.append(it["venue"])
            trace.append({"step": "findRoom", "args": {"code": it["venue"]},
                          "result": {"unresolved": True}})
    return unresolved


def save_resolved(items: list) -> int:
    """Append resolved events to the store, de-duped by name+date+venue."""
    store = loaders.load_events()
    for it in items:
        if it.get("resolved"):
            key = (it["eventName"], it["date"], it.get("roomId"))
            if not any((e["eventName"], e["date"], e.get("roomId")) == key for e in store):
                store.append(it)
    loaders.save_events(store)
    return len(store)


def validate_events(items: list) -> list:
    missing_by_item = []
    for idx, it in enumerate(items):
        missing = [f for f in EVENT_REQUIRED if not it.get(f)]
        if missing:
            missing_by_item.append({"itemIndex": idx, "missing": missing,
                                    "draft": {k: it.get(k, "") for k in EVENT_REQUIRED}})
    return missing_by_item


def event_clarification_question(missing_by_item: list) -> str:
    m = missing_by_item[0]
    fields = ", ".join(EVENT_LABELS[f] for f in m["missing"])
    ev = m["draft"].get("eventName")
    return f"I'm missing the {fields} for {('\"' + ev + '\"') if ev else 'one event'}. Please fill in:"


def filter_by_period(store: list, period: str) -> list:
    """period = today | 7d | 2w | 1m | all."""
    today = dt.date.today()
    horizons = {"today": 0, "7d": 7, "2w": 14, "1m": 31}

    def in_period(e):
        try:
            d = dt.date.fromisoformat(e.get("date", "")[:10])
        except ValueError:
            return period == "all" or period not in horizons
        if period == "today":
            return d == today
        if period in horizons:
            return today <= d <= today + dt.timedelta(days=horizons[period])
        return True
    return [e for e in store if in_period(e)]


def delete_matching(eventName: str = "", date: str = "", roomId: str = "") -> int:
    """Delete saved events by optional name/date/roomId filters; returns new size."""
    store = loaders.load_events()

    def keep(e):
        if eventName and e.get("eventName") != eventName:
            return True
        if date and e.get("date", "")[:10] != date:
            return True
        if roomId and e.get("roomId") != roomId:
            return True
        return False
    store = [e for e in store if keep(e)]
    loaders.save_events(store)
    return len(store)
