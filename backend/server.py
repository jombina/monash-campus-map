"""P2 Agent Backend — Feature 2: Timetable → next class → route.

Endpoints:
  GET  /ping                      health check
  GET  /find-room?code=6-3-04     resolve room code -> coordinates + building/level
  GET  /route?from=lat,lng&to=roomId   walking route with segments
  POST /timetable                 photo (multipart "photo") or {"text": "..."}
                                  -> {items, nextClass, unresolved, trace}
  GET  /demo                      test page for manual checking

Run:  ../.venv/bin/uvicorn server:app --reload --port 8000
"""
import json
import os
import re
import time
import datetime as dt
from pathlib import Path

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from openai import OpenAI

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent

# ---------------------------------------------------------------- config
env = {}
if (BASE / ".env").exists():
    env = dict(l.strip().split("=", 1) for l in (BASE / ".env").read_text().splitlines() if "=" in l)
API_KEY = env.get("ILMU_API_KEY", "")
BASE_URL = env.get("ILMU_BASE_URL", "https://api.ilmu.ai/v1")
VISION_MODEL = "ilmu-vision-v1.3"
CHAT_MODEL = "ilmu-v3.1"

client = OpenAI(api_key=API_KEY, base_url=BASE_URL) if API_KEY else None

app = FastAPI(title="P2 Agent Backend", version="0.1")
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)

# ---------------------------------------------------------------- room index
ROOMS = json.load(open(BASE / "rooms.json"))
EVENTS_FILE = BASE / "events.json"

def _search_variants(code: str):
    """'6-3-04' / '6304' -> building '6', level 3, number '04' variants."""
    out = {code.strip().upper()}
    m = re.match(r"^(\w+)-(\d+)-(\d+)$", code.strip())
    if m:
        b, lvl, num = m.groups()
        out.add(f"{b}{lvl}{num}")            # 6304
        out.add(f"{b}{lvl}{num.lstrip('0') or '0'}")
    m = re.match(r"^(\w)(\d)(\d{2})$", code.strip())
    if m:
        b, lvl, num = m.groups()
        out.add(f"{b}-{lvl}-{num}")          # 6-3-04
    return out

def _alternates(cands, n=3):
    return [{"roomId": r["roomId"], "title": r["title"], "building": r["building"],
             "level": r["level"]} for r in cands[:n]]

def find_room(code: str):
    """Resolve a room code/title -> (room|None, score, quality, alternates).

    Stages: exact -> decoded 4-digit from verbose names -> digit-prefix match
    -> nearest numbered room in the decoded building/level -> name substring.
    """
    q = code.strip()
    if not q:
        return None, 0.0, "none", []
    ql = q.lower()

    # 4-digit room number, from '9501' or trailing digits of verbose names
    m4 = None
    if len(q) > 6:
        m4 = re.search(r"(\d{4})(?!.*\d)", q)
    digits = (m4.group(1) if m4 else (q if re.fullmatch(r"\d{4}", q) else "")).lower()

    # 1. exact: roomId, full title, or base code before ' | '
    variants = {v.upper() for v in _search_variants(q)}
    # MazeMap prefixes Link Deck rooms with M: 'LD31' <-> 'MLD31'
    mld = re.fullmatch(r"M?LD(\d)", q.strip(), re.I) or re.fullmatch(r"M?LD(\d{2})", q.strip(), re.I)
    if mld:
        variants.add(("MLD" + mld.group(1)).upper())
        variants.add(("LD" + mld.group(1)).upper())
    for r in ROOMS:
        base = r["title"].split(" | ")[0].strip().upper()
        if r["title"].upper() in variants or r["roomId"].upper() in variants or base in variants:
            return r, 1.0, "exact", []
    for r in ROOMS:
        if ql == r["title"].lower() or ql in (a.lower() for a in r["aliases"]):
            return r, 0.95, "exact", []

    # 2. decoded 4-digit from verbose Allocate+ names
    if m4:
        r, s, quality, _ = find_room(m4.group(1))
        if r and s >= 0.9:
            return r, s, "decoded", []

    # 3. digit-prefix: titles starting with the room number (6117 -> 6117A/6117B)
    if digits:
        cands = [r for r in ROOMS if r["title"].lower().startswith(digits)]
        if cands:
            bnum, lvl = digits[0], digits[1]
            def rank(r):
                s = 0.85
                if not r["title"].lower().startswith("m"):   # M-codes are MazeMap internals
                    s += 0.02
                if r["buildingNum"].lower().startswith(bnum) or bnum in r["buildingNum"].lower():
                    s += 0.01
                if str(r["level"]) == lvl:
                    s += 0.01
                return min(s, 0.89)
            cands.sort(key=rank, reverse=True)
            return cands[0], rank(cands[0]), "digit", _alternates(cands)

    # 4. number not in index: nearest numbered room in the same building+level
    if digits:
        bnum, lvl = digits[0], int(digits[1])
        pat = re.compile(rf"^{bnum}{lvl}\d{{2}}")
        same = [r for r in ROOMS if pat.match(r["title"].lower())]
        if same:
            same.sort(key=lambda r: abs(int(pat.match(r["title"].lower()).group(0)[2:]) - int(digits[2:])))
            return same[0], 0.6, "nearest", _alternates(same)

    # 5. name substring (only when no room number was present)
    if not digits:
        scored = []
        for r in ROOMS:
            t = r["title"].lower()
            if ql in t or t in ql:
                scored.append((0.8, r))
        if scored:
            scored.sort(key=lambda x: -x[0])
            return scored[0][1], 0.8, "fuzzy", _alternates([r for _, r in scored])

    # 6. unresolved; offer same-building guesses if we can decode anything
    alts = []
    if digits:
        alts = _alternates([r for r in ROOMS if r["buildingNum"].lower().startswith(digits[0])][:3])
    return None, 0.0, "none", alts

def walk_minutes(from_lat, from_lng, to_lat, to_lng):
    """Straight-line with detour factor, matching the map's own ETA heuristic."""
    dist = ((from_lat - to_lat) ** 2 + (from_lng - to_lng) ** 2) ** 0.5 * 111320
    return max(1, round(dist * 1.3 / 80))    # 80 m/min ≈ 4.8 km/h

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
REQUIRED_FIELDS = ["unitCode", "room", "day", "startTime", "endTime"]
FIELD_LABELS = {"unitCode": "unit code", "room": "room/venue",
                "day": "day", "startTime": "start time", "endTime": "end time"}

def validate_items(items: list):
    """Flag items missing required info. Returns list of clarification requests."""
    missing_by_item = []
    for idx, it in enumerate(items):
        missing = [f for f in REQUIRED_FIELDS if not it.get(f)]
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

# ---------------------------------------------------------------- ILMU calls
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
- Timetables come from many sources (Allocate+, screenshots, PDFs, handwritten)
  with different layouts — adapt to whatever structure you see.
Return ONLY the JSON array, no prose."""

def call_vision(image_bytes: str | None, text: str | None, trace: list):
    """Extract classes via ilmu-vision-v1.3 (image) or ilmu-v3.1 (text)."""
    t0 = time.time()
    if image_bytes:
        b64 = image_bytes
        messages = [{
            "role": "user",
            "content": [
                {"type": "text", "text": VISION_PROMPT},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
            ],
        }]
        model = VISION_MODEL
    else:
        messages = [{"role": "user", "content": f"{VISION_PROMPT}\n\nTimetable text:\n{text}"}]
        model = CHAT_MODEL
    r = client.chat.completions.create(model=model, messages=messages, max_tokens=2000)
    raw = r.choices[0].message.content
    trace.append({"step": "extract", "model": model, "ms": round((time.time() - t0) * 1000),
                  "output_preview": raw[:400]})
    return parse_items(raw)

def parse_items(raw: str):
    """Robust JSON array extraction from a model reply."""
    m = re.search(r"\[.*\]", raw, re.S)
    if not m:
        return []
    try:
        arr = json.loads(m.group(0))
    except json.JSONDecodeError:
        return []
    items = []
    for a in arr:
        if not isinstance(a, dict):
            continue
        items.append({
            "unitCode": str(a.get("unitCode", "")).strip(),
            "unitName": str(a.get("unitName", "")).strip(),
            "room": str(a.get("room", "")).strip(),
            "day": str(a.get("day", "")).strip().title(),
            "startTime": str(a.get("startTime", "")).strip(),
            "endTime": str(a.get("endTime", "")).strip(),
            "type": str(a.get("type", "")).strip() or "Class",
        })
    return items

def parse_timetable_text(text: str):
    """Regex fallback: lines like 'FIT1045  Tutorial  6-3-04  Thu 14:00-16:00'."""
    items = []
    for line in text.splitlines():
        m = re.search(
            r"([A-Z]{3}\d{4}[A-Z]?)\s+(?:([A-Za-z ]+?)\s+)?(\d{1,2}-\d{1,2}-\d{2,3}|\d{4}|M\d{4})"
            r".*?(Mon|Tue|Wed|Thu|Fri|Saturday|Sunday)?\s*(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})",
            line, re.I)
        if m:
            day = {"Mon": "Monday", "Tue": "Tuesday", "Wed": "Wednesday",
                   "Thu": "Thursday", "Fri": "Friday"}.get(m.group(4), m.group(4) or "")
            items.append({
                "unitCode": m.group(1), "unitName": (m.group(2) or "").strip(),
                "room": m.group(3), "day": day.title(),
                "startTime": m.group(5), "endTime": m.group(6),
                "type": (m.group(2) or "Class").strip(),
            })
    return items

# ---------------------------------------------------------------- enrich
def enrich(items: list, trace: list):
    """Resolve rooms, compute nextClass + leaveBy. Mutates items in place."""
    now = dt.datetime.now()
    unresolved = []
    for it in items:
        room, score, quality, alts = find_room(it["room"])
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
            trace.append({"step": "findRoom", "tool": "findRoom",
                          "args": {"code": it["room"]},
                          "result": {"roomId": room["roomId"], "score": score,
                                     "quality": quality}})
        else:
            unresolved.append(it["room"])
            if alts:
                it["alternatives"] = alts
            trace.append({"step": "findRoom", "tool": "findRoom",
                          "args": {"code": it["room"]},
                          "result": {"unresolved": True, "alternatives": alts}})
        # parse day+time -> datetime
        try:
            idx = next(i for i, d in enumerate(DAY_NAMES) if d.startswith(it["day"][:3]))
            h, mi = map(int, it["startTime"].split(":"))
            it["_start"] = now.replace(hour=h, minute=mi, second=0, microsecond=0) \
                + dt.timedelta(days=(idx - now.weekday()) % 7)
        except Exception:
            it["_start"] = None

    upcoming = sorted([i for i in items if i["_start"] and i["_start"] >= now],
                      key=lambda i: i["_start"])
    next_class = None
    if upcoming:
        nc = upcoming[0]
        mins = int((nc["_start"] - now).total_seconds() // 60)
        nc["minutesUntil"] = mins
        if nc.get("lat") and nc.get("lng"):
            # campus centre as pseudo-user location for leave-by until frontend sends real GPS
            walk_m = walk_minutes(3.0652, 101.6071, nc["lat"], nc["lng"])
            nc["walkMinutes"] = walk_m
            leave = nc["_start"] - dt.timedelta(minutes=walk_m + 3)  # 3-min buffer
            nc["leaveBy"] = leave.strftime("%H:%M")
            nc["route"] = route_between(3.0652, 101.6071, nc["lat"], nc["lng"], nc.get("roomId"))
            trace.append({"step": "nextClass", "tool": "walkTime",
                          "args": {"to": nc["roomId"]},
                          "result": {"minutesUntil": mins, "leaveBy": nc["leaveBy"]}})
        next_class = {k: v for k, v in nc.items() if not k.startswith("_")}
    items = [{k: v for k, v in it.items() if not k.startswith("_")} for it in items]
    return items, next_class, unresolved

def route_between(from_lat, from_lng, to_lat, to_lng, to_room=None):
    mins = walk_minutes(from_lat, from_lng, to_lat, to_lng)
    dist = round(mins * 80 / 1.3)
    return {
        "totalMinutes": mins,
        "distanceMeters": dist,
        "segments": [{"type": "walk", "instruction":
                      f"Walk to {to_room or 'destination'}", "minutes": mins}],
    }

# ---------------------------------------------------------------- endpoints
@app.get("/ping")
def ping():
    return {"ok": True, "rooms": len(ROOMS), "vision": bool(client)}

@app.get("/find-room")
def get_find_room(code: str):
    room, score, quality, alts = find_room(code)
    if not room:
        return JSONResponse({"error": "room not found", "code": code,
                             "alternatives": alts}, status_code=404)
    room = dict(room)
    room["score"] = score
    room["matchQuality"] = quality
    if alts:
        room["alternatives"] = alts
    return room

@app.get("/route")
def get_route(from_: str = None, to: str = "", fromLat: float = None, fromLng: float = None,
              fromNode: str = None):
    """Graph-based route when both endpoints are waypoint nodes (or resolvable to them);
    falls back to straight-line estimate otherwise."""
    trace = []
    # resolve 'to' -> waypoint node or room coordinates
    dst_node = to if to in WP_NODES else None
    dest = None
    if not dst_node:
        dest, score, quality, alts = find_room(to)
        if not dest:
            raise HTTPException(404, {"error": "destination not found", "to": to})
        # map destination room onto nearest graph node on the same level+building
        dst_node = min(
            (n for n, p in WP_NODES.items()
             if p.get("building") == dest.get("buildingNum") and p.get("level") == dest.get("level")),
            key=lambda n: (WP_NODES[n]["lat"] - dest["lat"]) ** 2 + (WP_NODES[n]["lng"] - dest["lng"]) ** 2,
            default=None)

    # resolve 'from' -> waypoint node
    src_node = fromNode if fromNode in WP_NODES else None
    if not src_node:
        for n, p in WP_NODES.items():     # nearest node to given GPS point
            if fromLat is not None:
                src_node = min(WP_NODES, key=lambda n:
                    (WP_NODES[n]["lat"] - fromLat) ** 2 + (WP_NODES[n]["lng"] - (fromLng or 0)) ** 2)
                break

    if src_node and dst_node:
        gr = graph_route(src_node, dst_node)
        if gr:
            gr["source"] = "waypoint-graph"
            return gr
    # fallback: straight line
    if dest is None:
        raise HTTPException(404, {"error": "no route", "to": to})
    if fromLat is None and from_:
        fromLat, fromLng = map(float, from_.split(","))
    if fromLat is None:
        fromLat, fromLng = 3.0652, 101.6071
    return route_between(fromLat, fromLng, dest["lat"], dest["lng"], dest["roomId"])

@app.post("/timetable")
async def timetable(
    photo: UploadFile | None = File(None),
    text: str = Form(None),
    draft: str = Form(None),
    followUp: str = Form(None),
):
    """Extract classes from a photo or text.

    If required info is missing, returns needsClarification + question.
    The frontend then re-posts with draft=<previous items JSON> and
    followUp=<the user's answer>; the answer is merged into the draft.
    """
    if not client:
        raise HTTPException(503, "ILMU_API_KEY not configured")
    trace = []
    try:
        if draft and followUp:
            items = json.loads(draft)
            trace.insert(0, {"step": "clarification", "userAnswer": followUp[:200]})
            missing_ctx = [f for it in items for f in REQUIRED_FIELDS if not it.get(f)]
            merge_prompt = (f"{VISION_PROMPT}\n\nA student's timetable was extracted but "
                            f"these fields are missing: {', '.join(missing_ctx) or 'none'}.\n"
                            f"Current draft: {json.dumps(items)}\n"
                            f"The student answered: \"{followUp}\"\n"
                            f"Return the COMPLETE corrected JSON array (draft items with the "
                            f"answer applied). Return ONLY the JSON array.")
            merged = parse_items(client.chat.completions.create(
                model=CHAT_MODEL,
                messages=[{"role": "user", "content": merge_prompt}],
                max_tokens=2000).choices[0].message.content)
            trace.append({"step": "merge", "output_preview": str(merged)[:300]})
            if merged:                     # model returned the full corrected array
                items = merged
        elif photo:
            img = await photo.read()
            b64 = __import__("base64").b64encode(img).decode()
            items = call_vision(b64, None, trace)
        elif text:
            items = call_vision(None, text, trace)
            if not items:                      # fallback: regex parse
                items = parse_timetable_text(text)
                trace.append({"step": "fallback", "parser": "regex", "items": len(items)})
        else:
            raise HTTPException(400, "send a photo file or text field (or draft+followUp)")
    except HTTPException:
        raise
    except Exception as e:
        trace.append({"step": "error", "error": str(e)[:300]})
        return JSONResponse({"error": "extraction failed", "detail": str(e)[:200],
                             "items": [], "nextClass": None, "unresolved": [], "trace": trace},
                            status_code=502)
    items, next_class, unresolved = enrich(items, trace)
    missing = validate_items(items)
    resp = {"items": items, "nextClass": next_class, "unresolved": unresolved,
            "trace": trace, "source": "photo" if photo else ("clarification" if draft else "text")}
    if missing:
        resp["needsClarification"] = True
        resp["clarification"] = {"missingByItem": missing,
                                 "question": clarification_question(missing)}
        resp["draft"] = items              # frontend echoes this back with followUp
    return resp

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

@app.post("/event")
async def event(
    photo: UploadFile | None = File(None),
    text: str = Form(None),
    draft: str = Form(None),
    followUp: str = Form(None),
):
    """Extract events from a poster photo or text, resolve venues.

    Same clarification contract as /timetable: response carries
    needsClarification + draft; re-post with draft+followUp to fill gaps.
    """
    if not client:
        raise HTTPException(503, "ILMU_API_KEY not configured")
    trace = []
    try:
        if draft and followUp:
            items = json.loads(draft)
            trace.insert(0, {"step": "clarification", "userAnswer": followUp[:200]})
            missing_ctx = [f for it in items for f in EVENT_REQUIRED if not it.get(f)]
            merge_prompt = (f"{EVENT_PROMPT}\n\nEvents were extracted but these fields "
                            f"are missing: {', '.join(missing_ctx) or 'none'}.\n"
                            f"Current draft: {json.dumps(items)}\n"
                            f"The student answered: \"{followUp}\"\n"
                            f"Return the COMPLETE corrected JSON array. ONLY the JSON array.")
            merged = parse_items(client.chat.completions.create(
                model=CHAT_MODEL,
                messages=[{"role": "user", "content": merge_prompt}],
                max_tokens=2000).choices[0].message.content)
            trace.append({"step": "merge", "output_preview": str(merged)[:300]})
            if merged:
                items = merged
        elif photo:
            img = await photo.read()
            b64 = __import__("base64").b64encode(img).decode()
            items = _extract_events(b64, None, trace)
        elif text:
            items = _extract_events(None, text, trace)
        else:
            raise HTTPException(400, "send a photo file or text field (or draft+followUp)")
    except HTTPException:
        raise
    except Exception as e:
        trace.append({"step": "error", "error": str(e)[:300]})
        return JSONResponse({"error": "extraction failed", "detail": str(e)[:200],
                             "items": [], "unresolved": [], "trace": trace}, status_code=502)

    # resolve venues -> lat/lng
    unresolved = []
    for it in items:
        it["eventName"] = str(it.get("eventName", "")).strip()
        it["venue"] = str(it.get("venue", "")).strip()
        it["date"] = str(it.get("date", "")).strip()
        it["time"] = str(it.get("time", "")).strip()
        it["organizer"] = str(it.get("organizer", "")).strip()
        room, score, quality, alts = find_room(it["venue"])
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

    # persist into events.json (append, de-dup by name+date+venue)
    store = []
    if EVENTS_FILE.exists():
        try:
            store = json.loads(EVENTS_FILE.read_text())
        except json.JSONDecodeError:
            store = []
    if not (draft and followUp):           # don't re-append during clarification merge
        for it in items:
            if it["resolved"]:
                key = (it["eventName"], it["date"], it.get("roomId"))
                if not any((e["eventName"], e["date"], e.get("roomId")) == key for e in store):
                    store.append(it)
        EVENTS_FILE.write_text(json.dumps(store, indent=1))

    missing = _validate_events(items)
    resp = {"items": items, "unresolved": unresolved, "trace": trace,
            "saved": len(store), "source": "photo" if photo else
            ("clarification" if draft else "text")}
    if missing:
        resp["needsClarification"] = True
        resp["clarification"] = {"missingByItem": missing,
                                 "question": _event_clarification_question(missing)}
        resp["draft"] = items
    return resp

@app.get("/events")
def list_events(period: str = "all"):
    """Saved events. period = today | 7d | 2w | 1m | all."""
    if not EVENTS_FILE.exists():
        return {"events": []}
    try:
        store = json.loads(EVENTS_FILE.read_text())
    except json.JSONDecodeError:
        store = []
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
    return {"events": [e for e in store if in_period(e)]}

@app.delete("/events")
def delete_event(eventName: str = "", date: str = "", roomId: str = ""):
    """Delete a saved event by name+date+roomId (all optional filters)."""
    if not EVENTS_FILE.exists():
        return {"deleted": 0, "saved": 0}
    store = json.loads(EVENTS_FILE.read_text())
    def keep(e):
        if eventName and e.get("eventName") != eventName: return True
        if date and e.get("date", "")[:10] != date: return True
        if roomId and e.get("roomId") != roomId: return True
        return False
    store = [e for e in store if keep(e)]
    EVENTS_FILE.write_text(json.dumps(store, indent=1))
    return {"saved": len(store)}

EVENT_REQUIRED = ["eventName", "venue", "date", "time"]
EVENT_LABELS = {"eventName": "event name", "venue": "venue", "date": "date",
                "time": "time", "organizer": "organizer"}

def _validate_events(items: list):
    missing_by_item = []
    for idx, it in enumerate(items):
        missing = [f for f in EVENT_REQUIRED if not it.get(f)]
        if missing:
            missing_by_item.append({"itemIndex": idx, "missing": missing,
                                    "draft": {k: it.get(k, "") for k in EVENT_REQUIRED}})
    return missing_by_item

def _event_clarification_question(missing_by_item: list) -> str:
    m = missing_by_item[0]
    fields = ", ".join(EVENT_LABELS[f] for f in m["missing"])
    ev = m["draft"].get("eventName")
    return f"I'm missing the {fields} for {('\"' + ev + '\"') if ev else 'one event'}. Please fill in:"

def _extract_events(image_b64: str | None, text: str | None, trace: list):
    t0 = time.time()
    today = dt.date.today().isoformat()
    prompt = EVENT_PROMPT.replace("{today}", today)
    if image_b64:
        messages = [{"role": "user", "content": [
            {"type": "text", "text": prompt},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"}},
        ]}]
        model = VISION_MODEL
    else:
        messages = [{"role": "user", "content": prompt + f"\n\nEvent text:\n{text}"}]
        model = CHAT_MODEL
    r = client.chat.completions.create(model=model, messages=messages, max_tokens=2000)
    raw = r.choices[0].message.content
    trace.append({"step": "extract", "model": model, "ms": round((time.time() - t0) * 1000),
                  "output_preview": raw[:400]})
    m = re.search(r"\[.*\]", raw, re.S)
    if not m:
        return []
    try:
        arr = json.loads(m.group(0))
    except json.JSONDecodeError:
        return []
    out = []
    for a in arr:
        if not isinstance(a, dict):
            continue
        out.append({
            "eventName": str(a.get("eventName", "")).strip(),
            "venue": str(a.get("venue", "")).strip(),
            "date": str(a.get("date", "")).strip(),
            "time": str(a.get("time", "")).strip(),
            "organizer": str(a.get("organizer", "")).strip(),
        })
    return out

# ---------------------------------------------------------------- waypoint graph
WP = json.load(open(BASE / "waypoints.json"))
WP_NODES = WP["nodes"]
WP_EDGES = WP["edges"]
WALK_SPEED = WP["meta"]["walkSpeedMPerMin"]

def _graph_adj():
    adj = {n: [] for n in WP_NODES}
    for a, b, mins in WP_EDGES:
        adj[a].append((b, float(mins)))
        adj[b].append((a, float(mins)))
    return adj

def _walk_instruction(a, b, pa, pb):
    """Human instruction for a walk edge between corridor nodes/door stubs."""
    def door_id(nid):
        m = re.match(r"^L(\d)-(.+)$", nid)
        return m.group(2) if m else None
    da, db = door_id(a), door_id(b)
    if da and not db:
        return f"Pass door {da} and continue along the corridor"
    if db and not da:
        return f"Walk along the corridor to door {db}"
    if da and db:
        return f"Walk past door {da} to door {db}"
    if pa.get('level') != pb.get('level'):
        return f"Move from Level {pa.get('level')} to Level {pb.get('level')}"
    return f"Walk along the Level {pa.get('level')} corridor"

def graph_route(src: str, dst: str):
    """Dijkstra over the waypoint graph. Returns (segments, totalMinutes) or None."""
    if src not in WP_NODES or dst not in WP_NODES:
        return None
    import heapq
    adj = _graph_adj()
    dist = {src: 0.0}
    prev = {}
    pq = [(0.0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, 1e9):
            continue
        if u == dst:
            break
        for v, w in adj[u]:
            nd = d + w
            if nd < dist.get(v, 1e9):
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
    if dst not in prev and src != dst:
        return None
    # walk back the path
    path = [dst]
    while path[-1] != src:
        path.append(prev[path[-1]])
    path.reverse()

    def node_info(n):
        p = WP_NODES[n]
        return {"id": n, "desc": p.get("desc", n), "building": p.get("building"),
                "level": p.get("level"), "lat": p["lat"], "lng": p["lng"]}

    segments, seg_id = [], 1
    for a, b in zip(path, path[1:]):
        pa, pb = WP_NODES[a], WP_NODES[b]
        if pa["type"] == "lift" or pb["type"] == "lift":
            t = "lift"
        elif pa.get("level") != pb.get("level"):
            t = "stairs"
        else:
            t = "walk"
        mins = next(w for x, y, w in WP_EDGES if {x, y} == {a, b})
        if t == "stairs":
            direction = "up" if (pb.get("level") or 0) > (pa.get("level") or 0) else "down"
            inst = f"Take the stairs {direction} to Level {pb.get('level')}"
        elif t == "lift":
            inst = f"Take the lift from Level {pa.get('level')} to Level {pb.get('level')}"
        else:
            inst = _walk_instruction(a, b, pa, pb)
        segments.append({"id": f"s{seg_id}", "instruction": inst, "type": t,
                         "from": node_info(a), "to": node_info(b), "minutes": round(mins, 1)})
        seg_id += 1
    # merge consecutive lift segments into one (lift shafts chain across levels)
    merged = []
    for s in segments:
        if merged and s["type"] == "lift" and merged[-1]["type"] == "lift":
            m = merged[-1]
            m["to"] = s["to"]
            m["minutes"] = round(m["minutes"] + s["minutes"], 1)
            m["instruction"] = f"Take the lift from Level {m['from']['level']} to Level {s['to']['level']}"
        else:
            merged.append(s)

    # renumber so IDs are consecutive (s1, s2, ...) for the tick-list feature
    for i, s in enumerate(merged, 1):
        s["id"] = f"s{i}"

    # coalesce: consecutive walk segments between plain corridor nodes collapse
    # into one "walk along corridor" step ending at the nearest door/landmark
    final = []
    i = 0
    def is_plain(nid):
        p = WP_NODES[nid]
        return p["type"] == "corridor" and not re.match(r"^L\d-[A-Za-z]?\d{4}", nid)
    while i < len(merged):
        s = merged[i]
        if (s["type"] == "walk" and i + 1 < len(merged)
                and merged[i + 1]["type"] == "walk"
                and is_plain(s["from"]["id"]) and is_plain(s["to"]["id"])):
            # extend until reaching a door node or a non-walk segment
            j = i
            while (j + 1 < len(merged) and merged[j + 1]["type"] == "walk"
                   and is_plain(merged[j]["from"]["id"]) and is_plain(merged[j]["to"]["id"])):
                j += 1
            grp = merged[i:j + 1]
            last = grp[-1]
            nxt = merged[j + 1] if j + 1 < len(merged) else None
            door = nxt["to"] if nxt else last["to"]
            mins = round(sum(x["minutes"] for x in grp), 1)
            lvl = s["from"]["level"]
            m = re.match(r"^L\d-([A-Za-z]?\d{4})", door["id"])
            target = f"door {m.group(1)}" if m else f"the {door.get('desc', door['id']).lower()}"
            final.append({"id": "", "type": "walk",
                          "instruction": f"Walk along the Level {lvl} corridor towards {target}",
                          "from": s["from"], "to": last["to"], "minutes": mins,
                          "via": [x["to"]["id"] for x in grp]})
            i = j + 1
        else:
            final.append(s)
            i += 1
    for k, s in enumerate(final, 1):
        s["id"] = f"s{k}"

    return {"segments": final,
            "totalMinutes": round(sum(s["minutes"] for s in final), 1),
            "nodes": [node_info(n) for n in path]}

SNAP_PROMPT = """This photo was taken inside or around Monash University Malaysia Building 6A
(or the walkway to the Library). Identify WHERE the photographer is standing.
Read any visible room identifiers: door LCD displays show e.g. "Tutorial 6305 (42)",
wall signs show room codes like 6-3-04 or 6304.
Also note landmarks: canteen/food stalls, lifts (blue "6" directory board), stairs,
toilets, water dispenser, Maybank/kkmart, Monash EI Hub, O.W.L, prayer room,
Library Learning Commons glass entrance.
Return ONLY JSON: {"roomId": "<room code or empty>", "landmark": "<one of canteen,
lift, stairs, toilets, water dispenser, maybank, ei hub, owl, prayer room, library
entrance, corridor, or empty>", "level": <1|2|3|null>, "clues": "<what you read>"}"""

@app.post("/snap")
async def snap(photo: UploadFile = File(...)):
    """Photo of surroundings -> inferred position (building/level/node)."""
    if not client:
        raise HTTPException(503, "ILMU_API_KEY not configured")
    trace = []
    t0 = time.time()
    try:
        img = await photo.read()
        b64 = __import__("base64").b64encode(img).decode()
        messages = [{"role": "user", "content": [
            {"type": "text", "text": SNAP_PROMPT},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
        ]}]
        r = client.chat.completions.create(model=VISION_MODEL, messages=messages, max_tokens=500)
        raw = r.choices[0].message.content
        trace.append({"step": "snap", "model": VISION_MODEL,
                      "ms": round((time.time() - t0) * 1000), "output_preview": raw[:400]})
        m = re.search(r"\{.*\}", raw, re.S)
        if not m:
            raise ValueError("no JSON in vision output")
        seen = json.loads(m.group(0))
    except Exception as e:
        trace.append({"step": "error", "error": str(e)[:200]})
        return JSONResponse({"error": "snap failed", "detail": str(e)[:200], "trace": trace},
                            status_code=502)

    candidates = []
    room_id = str(seen.get("roomId", "")).strip()
    if room_id:
        room, score, quality, alts = find_room(room_id)
        if room:
            # nearest waypoint node on that level
            lvl = room["level"]
            node = min((n for n, p in WP_NODES.items()
                        if p.get("level") == lvl and p.get("building") == room["buildingNum"]),
                       key=lambda n: (WP_NODES[n]["lat"] - room["lat"]) ** 2 +
                                     (WP_NODES[n]["lng"] - room["lng"]) ** 2, default=None)
            candidates.append({"source": "room-sign", "read": room_id, "confidence": 0.9,
                               "node": node or "L" + str(lvl), "roomId": room["roomId"],
                               "building": room["building"], "level": lvl,
                               "lat": room["lat"], "lng": room["lng"],
                               "description": f"Outside room {room['title']}"})
    landmark = str(seen.get("landmark", "")).strip().lower()
    level = seen.get("level")
    if landmark:
        alias = {"canteen": "canteen", "lift": "liftL1", "stairs": "L1",
                 "toilets": "toiletL1", "toilet": "toiletL1",
                 "water dispenser": "toiletL1", "maybank": "maybank",
                 "ei hub": "eiHub", "owl": "owl", "prayer room": "prayerRoom",
                 "library entrance": "libEntranceL1", "corridor": "L1"}
        for key, node in alias.items():
            if key in landmark:
                p = WP_NODES[node]
                lvl = level if level in (1, 2, 3) else p.get("level")
                # pick the level-matching node for lifts/toilets (same shaft each level)
                lvl_map = {"liftL1": "liftL1 liftL2 liftL3".split(),
                           "toiletL1": "toiletL1 toiletL2 toiletL3".split()}
                if node in lvl_map.get(node, []) or (node.startswith("lift") or node.startswith("toilet")):
                    base = node.rstrip("123") if node.startswith("lift") else node[:7] + "L"
                else:
                    base = None
                nnode = node
                if node.startswith("lift") and lvl in (1, 2, 3):
                    nnode = {"1": "liftL1", "2": "liftL2", "3": "liftL3"}[str(lvl)]
                if node == "toiletL1" and lvl in (1, 2, 3):
                    nnode = {"1": "toiletL1", "2": "toiletL2", "3": "toiletL3"}[str(lvl)]
                pp = WP_NODES[nnode]
                candidates.append({"source": "landmark", "read": landmark, "confidence": 0.7,
                                   "node": nnode, "roomId": None, "building": pp["building"],
                                   "level": lvl, "lat": pp["lat"], "lng": pp["lng"],
                                   "description": pp["desc"]})
                break
    if not candidates:
        return JSONResponse({"position": None, "candidates": [],
                             "message": "Could not identify the location. Try a photo showing a room door display or a clear landmark.",
                             "seen": seen, "trace": trace})
    candidates.sort(key=lambda c: -c["confidence"])
    return {"position": candidates[0], "candidates": candidates, "seen": seen, "trace": trace}

@app.get("/demo")
def demo():
    return FileResponse(BASE / "demo.html")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, port=8000)
