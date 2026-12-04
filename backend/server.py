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

def find_room(code: str):
    """Resolve a room code/title -> room dict, or closest match. Returns (room, score)."""
    q = code.strip()
    if not q:
        return None, 0.0
    # Verbose Allocate+ names like 'MA_Active Learning Classroom_9501':
    # the trailing 4-digit code is the real room identifier — try it first.
    m = re.search(r"(\d{4})(?!.*\d)", q)
    if m and len(q) > 6:
        room, score = find_room(m.group(1))
        if room and score >= 0.9:
            return room, score
    variants = _search_variants(q)
    vup = {v.upper() for v in variants}
    for r in ROOMS:
        # exact match on roomId, full title, or the base code before ' | '
        base = r["title"].split(" | ")[0].strip().upper()
        if r["title"].upper() in vup or r["roomId"].upper() in vup or base in vup:
            return r, 1.0
    ql = q.lower()
    for r in ROOMS:                          # alias / exact-title containment
        if ql == r["title"].lower() or ql in (a.lower() for a in r["aliases"]):
            return r, 0.95
    scored = []
    for r in ROOMS:
        t = r["title"].lower()
        if ql in t or t in ql:
            scored.append((0.8, r))
    if scored:
        return sorted(scored, key=lambda x: -x[0])[0][1], 0.8
    # fuzzy: title starting with same digits (e.g. '6304' vs '6304 | ALC')
    m = re.match(r"^(\d{4})", ql)
    if m:
        for r in ROOMS:
            if r["title"].lower().startswith(m.group(1)):
                return r, 0.7
    return None, 0.0

def walk_minutes(from_lat, from_lng, to_lat, to_lng):
    """Straight-line with detour factor, matching the map's own ETA heuristic."""
    dist = ((from_lat - to_lat) ** 2 + (from_lng - to_lng) ** 2) ** 0.5 * 111320
    return max(1, round(dist * 1.3 / 80))    # 80 m/min ≈ 4.8 km/h

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

# ---------------------------------------------------------------- ILMU calls
VISION_PROMPT = """You are reading a university timetable image or room sign.
Extract every class as a JSON array. Each item:
{"unitCode": "FIT1045", "unitName": "...", "room": "6-3-04", "day": "Thursday",
 "startTime": "14:00", "endTime": "16:00", "type": "Tutorial"}
Room codes are building-level-room (e.g. 6-3-04) or 4-digit (e.g. 6304) or M-codes.
Days: Monday..Friday. Times 24h HH:MM. Return ONLY the JSON array, no prose."""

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
        room, score = find_room(it["room"])
        it["resolved"] = room is not None
        if room:
            it["roomId"] = room["roomId"]
            it["building"] = room["building"]
            it["level"] = room["level"]
            it["lat"] = room["lat"]
            it["lng"] = room["lng"]
            trace.append({"step": "findRoom", "tool": "findRoom",
                          "args": {"code": it["room"]},
                          "result": {"roomId": room["roomId"], "score": score}})
        else:
            unresolved.append(it["room"])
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
    room, score = find_room(code)
    if not room:
        raise HTTPException(404, {"error": "room not found", "code": code})
    room = dict(room)
    room["score"] = score
    return room

@app.get("/route")
def get_route(from_: str = None, to: str = "", fromLat: float = None, fromLng: float = None):
    dest, _ = find_room(to)
    if not dest:
        raise HTTPException(404, {"error": "destination room not found", "to": to})
    if fromLat is None and from_:
        fromLat, fromLng = map(float, from_.split(","))
    if fromLat is None:
        fromLat, fromLng = 3.0652, 101.6071   # campus centre default
    return route_between(fromLat, fromLng, dest["lat"], dest["lng"], dest["roomId"])

@app.post("/timetable")
async def timetable(photo: UploadFile | None = File(None), text: str = Form(None)):
    if not client:
        raise HTTPException(503, "ILMU_API_KEY not configured")
    trace = []
    try:
        if photo:
            img = await photo.read()
            b64 = __import__("base64").b64encode(img).decode()
            items = call_vision(b64, None, trace)
        elif text:
            items = call_vision(None, text, trace)
            if not items:                      # fallback: regex parse
                items = parse_timetable_text(text)
                trace.append({"step": "fallback", "parser": "regex", "items": len(items)})
        else:
            raise HTTPException(400, "send either a photo file or text field")
    except HTTPException:
        raise
    except Exception as e:
        trace.append({"step": "error", "error": str(e)[:300]})
        return JSONResponse({"error": "extraction failed", "detail": str(e)[:200],
                             "items": [], "nextClass": None, "unresolved": [], "trace": trace},
                            status_code=502)
    items, next_class, unresolved = enrich(items, trace)
    return {"items": items, "nextClass": next_class, "unresolved": unresolved,
            "trace": trace, "source": "photo" if photo else "text"}

@app.get("/demo")
def demo():
    return FileResponse(BASE / "demo.html")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, port=8000)
