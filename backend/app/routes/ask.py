"""Ask route: POST /ask — rojak question -> weather-aware route answer.

Agent pipeline (each step recorded in the trace):
1. ILMU ASR when an audio clip is sent (the question can also arrive as text).
2. ILMU chat extracts {from, to} places from the question (rojak-friendly).
3. MetMalaysia weather via data.gov.my: forecast + active warnings.
4. MazeMap routing (cached) -> fastest vs covered options.
5. Reply text picks the covered option when it's raining (or hazy) and a
   covered option exists; otherwise the fastest route.

Any ILMU/MetMalaysia failure falls back to the prepared answer
("fallback": true, logs only) — never a hard 5xx. MazeMap is not called
during fallback; the prepared answer carries its own route summary.
"""

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.clients import ilmu_asr, ilmu_chat, metmalaysia
from app.fallbacks import ask as fb
from app.services import room_matcher, route_planner

router = APIRouter(tags=["ask"])

MAX_AUDIO_BYTES = 15 * 1024 * 1024

# Places the agent understands without ILMU — used in the clarification reply.
KNOWN_PLACES = ("Auditorium 2", "Library", "B4", "B5", "B6", "Canteen")

ASK_PROMPT = """You extract route endpoints from a student question about
Monash University Malaysia (Bandar Sunway campus). The question may be in
English, Malay or rojak (mixed). Common campus places: Auditorium 1/2,
Library (Learning & Commons, Level 3), room codes like 6307 or 6-3-04,
buildings B2-B7, Canteen.
Return ONLY JSON: {"from": "<place or room code, or null when the question
does not say>", "to": "<destination place or room code, or null>"}"""


@router.post("/ask")
async def ask(audio: UploadFile | None = File(None),
              text: str = Form(None)):
    """Rojak question (text or audio clip) -> weather-aware route reply."""
    trace = []
    try:
        if audio is not None:
            question = await _transcribe(audio, trace)
        elif text:
            if len(text) > 2000:
                raise HTTPException(413, "text too long (max 2000 chars)")
            question = text.strip()
            trace.append({"step": "heard", "input": "text",
                          "preview": question[:200]})
        else:
            raise HTTPException(400, "send an audio file or a text field")

        from_place, to_place = _resolve_places(question, trace)
        weather = metmalaysia.weather_now()
        trace.append({"step": "weather", "source": "data.gov.my",
                      "condition": weather["forecast"]["condition"],
                      "forecast": weather["forecast"]["text"]})

        route = _route(from_place, to_place, trace)
        return _answer(question, from_place, to_place, weather, route, trace)
    except HTTPException:
        raise
    except Exception as e:
        return fb.ask_failure(trace, str(e))


async def _transcribe(audio: UploadFile, trace: list) -> str:
    if audio.content_type and not (audio.content_type.startswith("audio/")
                                   or audio.content_type == "video/webm"):
        raise HTTPException(415, "audio file required")
    data = await audio.read()
    if not data:
        raise HTTPException(400, "audio file is empty")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "audio too large (max 15 MB)")
    import time
    t0 = time.time()
    question = ilmu_asr.transcribe(
        data, filename=audio.filename or "audio.webm",
        content_type=audio.content_type or "audio/webm")
    trace.append({"step": "heard", "input": "audio",
                  "ms": round((time.time() - t0) * 1000),
                  "preview": (question or "")[:200]})
    if not question or not question.strip():
        raise RuntimeError("asr returned empty text")
    return question.strip()


def _resolve_places(question: str, trace: list) -> tuple:
    """ILMU chat extracts the endpoints; then match them to campus places.

    Returns (from_place|None, to_place|None) — place dicts with placeId/lat/
    lon/z for MazeMap, or None when that endpoint is unknown/missing.
    """
    import time
    t0 = time.time()
    raw = ilmu_chat.chat(ASK_PROMPT + "\nQuestion: " + question, max_tokens=200)
    seen = ilmu_chat.extract_json_object(raw) or {}
    trace.append({"step": "understand", "model": ilmu_chat.config.CHAT_MODEL,
                  "ms": round((time.time() - t0) * 1000),
                  "from": seen.get("from"), "to": seen.get("to")})
    return _match_place(seen.get("from")), _match_place(seen.get("to"))


def _match_place(name) -> dict | None:
    """A place name/room code from the model -> a routable place dict."""
    if not name or not str(name).strip():
        return None
    room, _, quality, _ = room_matcher.find_room(str(name).strip())
    if not room:
        return None
    return {"placeId": str(room["poiId"]), "name": room["title"],
            "lat": room["lat"], "lon": room["lng"], "z": room.get("floorName")}


def _route(from_place: dict | None, to_place: dict | None,
           trace: list) -> dict | None:
    """Route plan for the resolved endpoints (MazeMap, cached per pair)."""
    if from_place is None or to_place is None:
        trace.append({"step": "route", "skipped": "missing endpoint"})
        return None
    plan = route_planner.plan(from_place, to_place)
    trace.append({
        "step": "route", "source": "MazeMap",
        "fromPlaceId": from_place["placeId"], "toPlaceId": to_place["placeId"],
        "fastestMin": plan["fastest"]["minutes"],
        "coveredMin": plan["covered"] and plan["covered"]["minutes"],
    })
    return plan


def _answer(question: str, from_place, to_place, weather: dict,
            route: dict | None, trace: list) -> dict:
    """Assemble the final reply: covered when rain/haze, else fastest."""
    condition = weather["forecast"]["condition"]
    recommend_covered = condition in ("rain", "haze") and route \
        and route["covered"] is not None

    if route is None:
        reply = ("Which place do you mean? Try e.g. 'Hujan, how to go Library "
                 "tak basah?' — I know " + ", ".join(KNOWN_PLACES) + ".")
        recommended = None
    elif recommend_covered:
        extra = route["covered"]["minutes"] - route["fastest"]["minutes"]
        reply = (f"Take the covered route via {route['covered']['via']['name']} "
                 f"to {to_place['name']}, {max(extra, 0)} min longer, "
                 f"you'll stay dry. Jom!")
        recommended = "covered"
    else:
        via = f" to {to_place['name']}"
        note = "" if condition == "clear" else f" ({weather['forecast']['text'].lower()} forecast, no covered shortcut)"
        reply = f"Fastest route{via}, {route['fastest']['minutes']} min{note}."
        recommended = "fastest"

    return {
        "question": question,
        "reply": reply,
        "weather": weather,
        "route": None if route is None else {
            "fromPlaceId": from_place and from_place["placeId"],
            "toPlaceId": to_place and to_place["placeId"],
            "recommended": recommended,
            "via": route["covered"]["via"] if recommend_covered else None,
            "condition": condition,
            "fastest": route["fastest"],
            "covered": route["covered"],
        },
        "trace": trace,
    }
