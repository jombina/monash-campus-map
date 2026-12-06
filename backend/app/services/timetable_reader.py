"""Timetable extraction and enrichment: ILMU vision/chat parse + regex fallback."""

import datetime as dt
import json
import re

from app.clients import ilmu_chat

VISION_PROMPT = """You are reading a university timetable image or room sign.
Extract every class as a JSON array. Each item:
{"unitCode": "FIT1045", "unitName": "...", "room": "6-3-04", "day": "Thursday",
 "startTime": "14:00", "endTime": "16:00", "type": "Tutorial"}
Rules:
- Copy text VERBATIM. Never invent or guess codes or names.
- unitCode is the unit identifier: usually 3 letters + 4 digits (FIT1045, MTH2010).
  It may appear before a colon ("FIT1058: Workshop"), at a line start, or in a
  table cell — take it from wherever it appears, exactly as written.
- unitName is the class/unit title shown with it ("Workshop", "Applied", a unit
  name, or the unitCode itself if no separate name is shown).
- The room is the room/venue token: a code like "6-3-04", "6304", "LD31", "M2308"
  or the first token of the location/venue line. If the location says "Zoom" or
  online, set room to "Online".
- Days: Monday..Friday (or Mon/Tue/...). Times 24h HH:MM (8-10am -> 08:00-10:00;
  formats vary: "8:00", "08:00", "8am" are all valid inputs).
- List EVERY activity as its own item. One unit often has several activities
  (e.g. "FIT1058 Workshop" and "FIT1058 Applied", or two Applied sessions on
  different days): each one is a separate item with its own type, day, time
  and room. Never merge or skip them.
- If a field can't be read, keep the item and leave that field "" (never drop
  the item). Put any text you could read for it in "text".
- Timetables come from many sources (Allocate+, screenshots, PDFs, handwritten)
  with different layouts — adapt to whatever structure you see.
Return ONLY the JSON array, no prose."""

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
REQUIRED_FIELDS = ["unitCode", "room", "day", "startTime", "endTime"]
SCHEDULE_FIELDS = ["day", "startTime"]
FIELD_LABELS = {"unitCode": "unit code", "room": "room/venue",
                "day": "day", "startTime": "start time", "endTime": "end time"}

CAMPUS_CENTRE = (3.0652, 101.6071)


def parse_items(raw: str) -> list:
    """Normalize a model reply into timetable item dicts."""
    return [_normalize(a) for a in ilmu_chat.extract_json_array(raw)]


def _normalize(a: dict) -> dict:
    return {
        "unitCode": str(a.get("unitCode", "")).strip(),
        "unitName": str(a.get("unitName", "")).strip(),
        "room": str(a.get("room", "")).strip(),
        "day": str(a.get("day", "")).strip().title(),
        "startTime": str(a.get("startTime", "")).strip(),
        "endTime": str(a.get("endTime", "")).strip(),
        "type": str(a.get("type", "")).strip() or "Class",
        "text": str(a.get("text", "")).strip(),
    }


def _full_day(day: str) -> str:
    d = (day or "").strip()[:3].lower()
    return next((n for n in DAY_NAMES if d and n.lower().startswith(d)), "")


def _hhmm(t: str) -> str:
    """'8:00', '08:00', '8am', '2:30 pm' -> 'HH:MM'; '' when unreadable."""
    m = re.fullmatch(r"\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap]\.?m\.?)?\s*", t or "", re.I)
    if not m or (m.group(2) is None and not m.group(3)):
        return ""
    h, mi = int(m.group(1)), int(m.group(2) or 0)
    ap = (m.group(3) or "").lower()[:1]
    if ap == "p" and h < 12:
        h += 12
    if ap == "a" and h == 12:
        h = 0
    return f"{h:02d}:{mi:02d}" if h < 24 and mi < 60 else ""


def _read_text(it: dict) -> str:
    if it.get("text"):
        return it["text"]
    parts = [it.get(k, "") for k in ("unitCode", "type", "room", "day", "startTime", "endTime")]
    return " ".join(p for p in parts if p and p != "Class")


def split_schedulable(items: list) -> tuple[list, list]:
    """Keep every class that has a day and start time; the rest go to `unread`
    with whatever was read, so nothing disappears silently. A missing or
    unmatched room keeps the class (flagged later as needsPlace)."""
    kept, unread = [], []
    for it in items:
        it = dict(it)
        it["day"] = _full_day(it.get("day", ""))
        it["startTime"] = _hhmm(it.get("startTime", ""))
        it["endTime"] = _hhmm(it.get("endTime", ""))
        if it["day"] and it["startTime"]:
            kept.append(it)
        else:
            unread.append({**it, "text": _read_text(it)})
    return kept, unread


def parse_timetable_text(text: str):
    """Regex fallback: lines like 'FIT1045  Tutorial  6-3-04  Thu 14:00-16:00'."""
    items = []
    for line in text.splitlines():
        m = re.search(
            r"([A-Z]{3}\d{4}[A-Z]?)\s+(?:([A-Za-z ]+?)\s+)?(\d{1,2}-\d{1,2}-\d{2,3}|\d{4}|M\d{4})"
            r".*?((?:Mon|Tues?|Wed(?:nes)?|Thu(?:rs)?|Fri|Satur|Sun)(?:day)?)?\s*(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})",
            line, re.I)
        if m:
            short = (m.group(4) or "")[:3].title()
            day = next((d for d in DAY_NAMES if short and d.startswith(short)), "")
            items.append({
                "unitCode": m.group(1), "unitName": (m.group(2) or "").strip(),
                "room": m.group(3), "day": day.title(),
                "startTime": m.group(5), "endTime": m.group(6),
                "type": (m.group(2) or "Class").strip(),
            })
    return items


def extract_from_image(image_b64: str, trace: list) -> list:
    raw = ilmu_chat.chat_vision(VISION_PROMPT, image_b64, trace=trace, step="extract")
    return parse_items(raw)


def extract_from_text(text: str, trace: list) -> list:
    raw = ilmu_chat.chat(f"{VISION_PROMPT}\n\nTimetable text:\n{text}",
                         trace=trace, step="extract")
    return parse_items(raw)


def merge_followup(draft_items: list, follow_up: str, trace: list) -> list:
    """Apply the student's clarification answer to a draft via the chat model."""
    missing_ctx = [f for it in draft_items for f in REQUIRED_FIELDS if not it.get(f)]
    merge_prompt = (f"{VISION_PROMPT}\n\nA student's timetable was extracted but "
                    f"these fields are missing: {', '.join(missing_ctx) or 'none'}.\n"
                    f"Current draft: {json.dumps(draft_items)}\n"
                    f"The student answered: \"{follow_up}\"\n"
                    f"Return the COMPLETE corrected JSON array (draft items with the "
                    f"answer applied). Return ONLY the JSON array.")
    merged = parse_items(ilmu_chat.chat(merge_prompt, trace=trace, step="merge"))
    return merged or draft_items


def validate_items(items: list) -> list:
    """Flag items that can't be scheduled. Returns list of clarification requests.

    Only day and start time block a class: a missing room or unit code keeps
    the class (needsPlace), so one unreadable cell never holds back the rest.
    """
    missing_by_item = []
    for idx, it in enumerate(items):
        missing = [f for f in SCHEDULE_FIELDS if not it.get(f)]
        if missing:
            missing_by_item.append({"itemIndex": idx, "missing": missing,
                                    "draft": {k: it.get(k, "") for k in REQUIRED_FIELDS}})
    return missing_by_item


def clarification_question(missing_by_item: list) -> str | None:
    """One natural question covering the first incomplete item."""
    if not missing_by_item:
        return None
    m = missing_by_item[0]
    fields = ", ".join(FIELD_LABELS[f] for f in m["missing"])
    draft = m["draft"]
    known = ", ".join(f"{FIELD_LABELS[k]}: {draft[k]}" for k in REQUIRED_FIELDS if draft[k])
    known = f" (I have: {known})" if known else ""
    return f"I'm missing the {fields} for one class{known}. Could you tell me?"


def _set_start(it: dict, now: dt.datetime) -> None:
    """Next occurrence of the class's day + start time (None if unreadable)."""
    try:
        idx = next(i for i, d in enumerate(DAY_NAMES) if d.startswith(it["day"][:3]))
        h, mi = map(int, it["startTime"].split(":"))
        it["_start"] = now.replace(hour=h, minute=mi, second=0, microsecond=0) \
            + dt.timedelta(days=(idx - now.weekday()) % 7)
    except Exception:
        it["_start"] = None


def enrich(items: list, trace: list, resolve: bool = True):
    """Resolve rooms, compute nextClass + leaveBy. Mutates items in place.

    Returns (items, next_class, unresolved). Uses room_matcher + route helpers.
    resolve=False keeps rooms the caller already placed (prepared answers).
    """
    from app.services import room_matcher

    now = dt.datetime.now()
    unresolved = []
    for it in items:
        if not resolve:
            _set_start(it, now)
            continue
        room, score, quality, alts = room_matcher.find_room(it.get("room", ""))
        it["resolved"] = room is not None
        it["needsPlace"] = room is None
        if room:
            it["roomId"] = room["roomId"]
            it["building"] = room["building"]
            it["level"] = room["level"]
            it["lat"] = room["lat"]
            it["lng"] = room["lng"]
            it["matchQuality"] = quality
            if alts:
                it["alternatives"] = alts
            trace.append({"step": "findRoom", "tool": "findRoom",
                          "args": {"code": it["room"]},
                          "result": {"roomId": room["roomId"], "score": score,
                                     "quality": quality}})
        else:
            if it.get("room"):
                unresolved.append(it["room"])
            if alts:
                it["alternatives"] = alts
            trace.append({"step": "findRoom", "tool": "findRoom",
                          "args": {"code": it["room"]},
                          "result": {"unresolved": True, "alternatives": alts}})
        _set_start(it, now)

    upcoming = sorted([i for i in items if i["_start"] and i["_start"] >= now],
                      key=lambda i: i["_start"])
    next_class = None
    if upcoming:
        nc = upcoming[0]
        mins = int((nc["_start"] - now).total_seconds() // 60)
        nc["minutesUntil"] = mins
        if nc.get("lat") and nc.get("lng"):
            # campus centre as pseudo-user location for leave-by until frontend sends real GPS
            clat, clng = CAMPUS_CENTRE
            walk_m = room_matcher.walk_minutes(clat, clng, nc["lat"], nc["lng"])
            nc["walkMinutes"] = walk_m
            leave = nc["_start"] - dt.timedelta(minutes=walk_m + 3)  # 3-min buffer
            nc["leaveBy"] = leave.strftime("%H:%M")
            nc["route"] = room_matcher.route_between(clat, clng, nc["lat"], nc["lng"],
                                                     nc.get("roomId"))
            trace.append({"step": "nextClass", "tool": "walkTime",
                          "args": {"to": nc["roomId"]},
                          "result": {"minutesUntil": mins, "leaveBy": nc["leaveBy"]}})
        next_class = {k: v for k, v in nc.items() if not k.startswith("_")}
    items = [{k: v for k, v in it.items() if not k.startswith("_")} for it in items]
    return items, next_class, unresolved
