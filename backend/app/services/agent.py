"""ILMU tool-calling agent for /ask.

One ilmu-v3.1 conversation decides everything: which places the question
mentions, whether the weather matters, and which route option answers best.
The agent loop allows at most 3 chat calls — 2 tool-calling rounds, then the
model must write its final reply. ILMU credit is expensive, so:

- every chat call uses a small max_tokens budget;
- ILMU is called once — any failure falls straight to the prepared answer;
- finished answers (question -> reply) are cached on disk and reused for
  10 minutes;
- speech is synthesized only when the request asks for it (speak=true), and
  the audio file is cached per reply text.

Tools exposed to the model:
- findPlace(text) — bge-m3 embeddings + bge-reranker over campus place names,
  returning a routable place.
- planRoute(from, to) — route_planner.plan: fastest vs covered options.
- getWeather() — MetMalaysia forecast + warnings.

The model decides covered vs fastest: covered when rain/haze is likely or the
question says hujan/basah/jerebu; when covered is null the fastest route is
already sheltered. The final reply is ONE short sentence in plain English
with at most one local word (e.g. "Take the Level 3 bridge to the Library,
+2 min, you'll stay dry. Jom!").
"""

import json
import re
import time
from urllib.parse import quote

from app import config
from app.clients import ilmu_chat, ilmu_embed, ilmu_tts, metmalaysia
from app.data import loaders
from app.fallbacks import voice as voice_fb
from app.services import route_planner, room_matcher

# Answer cache: question -> reply payload, mirrored to a JSON file so a
# restart starts warm. 10-minute TTL: forecasts change on the scale of hours,
# and repeats inside that window cost no ILMU credit.
_CACHE_FILE = loaders.BACKEND_DIR / "agent_cache.json"
_CACHE_TTL_S = 600

# ILMU credit budget per /ask request: at most 3 chat completions — 2 rounds
# of tool calls, then the model must answer.
_MAX_CHAT_CALLS = 3
_MAX_TOKENS = 300

# findPlace embeds the place-name corpus once per process; each distinct
# query then costs one rerank call over the shortlist.
_TOP_N = 12

_TTS_LANG = "en"

_corpus: list | None = None     # place names, order fixed per process
_corpus_vectors: list = []      # aligned with _corpus, fetched once
_query_cache: dict = {}         # query text -> shortlist names

# Route plan and weather captured from the tool rounds of the current run,
# replayed into the payload (and from the answer cache on cache hits).
_state: dict = {}

_CODE_TITLE = re.compile(r"^\w*\d")

_SYSTEM_PROMPT = """You are the campus route agent for Monash University
Malaysia (Bandar Sunway campus). Answer a student's question (English, Malay
or rojak) about how to get somewhere on campus, keeping dry when needed.

Use the tools: findPlace for every place or room code mentioned, getWeather
when the weather matters (or the question mentions rain), planRoute for the
resolved endpoints.

Decide covered vs fastest: prefer the covered option when rain or haze is
likely, or the question says hujan/basah/jerebu; when planRoute returns
covered: null, the fastest route is already sheltered — say so.

Then write ONE short reply (max ~25 words), plain English, at most one local
word (e.g. "Jom!"), stating the route, the extra minutes for the covered
option when chosen, and a dry/sheltered note when weather makes it matter.
No lists, no headers, no explanation of your steps."""

_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "findPlace",
            "description": (
                "Resolve a place mentioned in the question (name or room "
                "code, e.g. 'Library', 'Aud 2', '6307') to a campus place. "
                "Returns {placeId, name, lat, lon, z} or null."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "text": {"type": "string",
                             "description": "Place name or room code to resolve."},
                },
                "required": ["text"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "planRoute",
            "description": (
                "Route plan between two places found with findPlace: a "
                "fastest option and a covered (sheltered) option, which may "
                "be null when no covered route beats the fastest."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "from": {"type": "string",
                             "description": "Origin place name or id from findPlace."},
                    "to": {"type": "string",
                           "description": "Destination place name or id from findPlace."},
                },
                "required": ["from", "to"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "getWeather",
            "description": (
                "Current campus weather (MetMalaysia): forecast condition "
                "(rain/haze/clear), text, and active warnings."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
]


# --- agent loop ---

def run(question: str, speak: bool = False, trace: list | None = None) -> dict:
    """Run the agent for one question. Returns the full response payload.

    Raises RuntimeError when ILMU fails — the route layer falls back to the
    prepared answer. Tool-level failures never raise; they go back to the
    model as error JSON.
    """
    trace = trace if trace is not None else []
    question = (question or "").strip()
    _state.clear()

    cached = _answer_cache_get(question)
    if cached is not None:
        trace.append({"step": "answer", "source": "cache", "ms": 0})
        return _payload(reply=cached["reply"], speak=speak, trace=trace,
                        fastest=cached.get("fastest"),
                        covered=cached.get("covered"),
                        weather=cached.get("weather"))

    messages = [
        {"role": "system", "content": _SYSTEM_PROMPT},
        {"role": "user", "content": question},
    ]
    final = ""
    for round_no in range(1, _MAX_CHAT_CALLS + 1):
        last_round = round_no == _MAX_CHAT_CALLS
        t0 = time.time()
        msg = ilmu_chat.chat_with_tools(
            None if last_round else _TOOLS, messages, max_tokens=_MAX_TOKENS)
        messages.append(msg)
        trace.append({"step": "chat", "model": config.CHAT_MODEL,
                      "round": round_no,
                      "tool": [tc["function"]["name"]
                               for tc in msg["tool_calls"]] or None,
                      "ms": round((time.time() - t0) * 1000)})

        if not msg["tool_calls"]:
            final = (msg["content"] or "").strip()
            if final or last_round:
                break
            messages.append({"role": "user", "content": "Answer now please."})
            continue

        if last_round:
            # tool calls on the final round: answer with whatever text the
            # model produced — never a fourth chat call.
            final = (msg["content"] or "").strip()
            break

        for tc in msg["tool_calls"]:
            messages.append({
                "role": "tool",
                "tool_call_id": tc["id"],
                "name": tc["function"]["name"],
                "content": json.dumps(_run_tool(tc, trace)),
            })

    if not final:
        raise RuntimeError("model returned no reply text")

    out = _payload(reply=final, speak=speak, trace=trace,
                   fastest=_state.get("fastest"),
                   covered=_state.get("covered"),
                   weather=_state.get("weather"))
    _answer_cache_put(question, out)
    return out


def _run_tool(tool_call: dict, trace: list):
    """Execute one tool call; failures go back to the model as error JSON."""
    name = tool_call["function"]["name"]
    try:
        args = json.loads(tool_call["function"]["arguments"] or "{}")
    except json.JSONDecodeError:
        return {"error": "malformed tool arguments"}
    t0 = time.time()
    try:
        if name == "findPlace":
            result, model = find_place(str(args.get("text", ""))), \
                config.EMBED_MODEL
        elif name == "planRoute":
            result, model = plan_route(args.get("from"), args.get("to")), \
                "route_planner"
        elif name == "getWeather":
            result, model = metmalaysia.weather_now(), "metmalaysia"
        else:
            return {"error": f"unknown tool {name}"}
    except Exception as e:
        return {"error": str(e)[:200]}
    trace.append({"step": "tool", "model": model, "tool": name,
                  "ms": round((time.time() - t0) * 1000)})
    if name == "planRoute" and result:
        _state["fastest"] = result.get("fastest")
        _state["covered"] = result.get("covered")
    if name == "getWeather" and result:
        _state["weather"] = result
    return _compact(name, result)


def _compact(name: str, result):
    """Trim tool results to the fields the reply needs (small max_tokens)."""
    if name == "planRoute" and isinstance(result, dict):
        return {"source": result.get("source"),
                "fastest": _option(result.get("fastest")),
                "covered": _option(result.get("covered"))}
    if name == "getWeather" and isinstance(result, dict):
        f = result.get("forecast") or {}
        return {"forecast": {"condition": f.get("condition"),
                             "text": f.get("text")},
                "warnings": result.get("warnings", [])}
    return result


def _option(option: dict | None) -> dict | None:
    """Compact one route option; idempotent (cached options pass through)."""
    if option is None:
        return None
    via = option.get("via")
    if isinstance(via, dict):
        via = via.get("name")
    return {"minutes": option.get("minutes"),
            "openMetres": option.get("openMetres"),
            "via": via}


# --- tools ---

def find_place(text: str) -> dict | None:
    """A place name/room code -> a routable place dict, or None.

    Room codes and exact names match the room index directly (free); free
    text (rojak phrasing) is resolved with bge-m3 embeddings over the place
    names plus bge-reranker on the top candidates. The corpus is embedded
    once per process; each distinct query is one rerank call. When the
    embedding call fails, a token-overlap shortlist keeps findPlace working.
    """
    text = (text or "").strip()
    if not text:
        return None
    room, score, quality, _ = room_matcher.find_room(text)
    if room and score >= 0.8 and quality not in ("digit", "nearest"):
        return _place_of(room)

    shortlist = _shortlist(text)
    if not shortlist:
        return None
    try:
        results = ilmu_embed.rerank(text, shortlist, top_n=1)
    except Exception:
        results = []
    if not results or results[0]["relevance_score"] < 0.3:
        return None

    shortlist = _shortlist(text)
    if not shortlist:
        return None
    results = ilmu_embed.rerank(text, shortlist, top_n=1)
    if not results or results[0]["relevance_score"] < 0.3:
        return None
    best = shortlist[results[0]["index"]]
    room, score, _, _ = room_matcher.find_room(best)
    if room and score >= 0.5:
        return _place_of(room)
    return None


def _place_corpus() -> list:
    """Distinct human-readable place names (fixed order, per process)."""
    global _corpus
    if _corpus is None:
        seen, names = set(), []
        for r in loaders.ROOMS:
            title = r["title"].split(" | ")[0].strip()
            if title and title not in seen \
                    and not _CODE_TITLE.match(title) \
                    and r.get("poiId") is not None:
                seen.add(title)
                names.append(title)
        _corpus = names
    return _corpus


def _shortlist(text: str) -> list:
    """Top candidate names for a query: cosine over bge-m3 embeddings when
    the corpus is embedded, else token overlap. Query results are memoized
    so repeated questions cost no embedding calls."""
    key = text.lower()
    if key in _query_cache:
        return _query_cache[key]
    corpus = _place_corpus()
    if _ensure_corpus_vectors():
        top = _cosine_top(_embed([key])[0], _corpus_vectors, _TOP_N)
        result = [corpus[i] for i in top]
    else:
        result = sorted(corpus,
                        key=lambda t: _lex_score(key, t.lower()),
                        reverse=True)[:_TOP_N]
    _query_cache[key] = result
    return result


def _ensure_corpus_vectors() -> bool:
    """Embed the corpus once per process; False (lexical fallback) on
    failure — findPlace still works, just less fuzzily."""
    global _corpus_vectors, _corpus
    if _corpus_vectors:
        return True
    if not config.has_api_key():
        return False
    try:
        _corpus_vectors = _embed(_place_corpus())
        return True
    except Exception:
        return False


def _embed(texts: list) -> list:
    return ilmu_embed.embed(texts)


def _lex_score(query: str, name: str) -> float:
    """Token-overlap score between a query and a place name (no network)."""
    q, n = set(query.split()), set(name.split())
    return len(q & n) / len(q | n) if q and n else 0.0


def _cosine_top(query_vec, doc_vecs, top_n: int) -> list:
    """Indices of the top_n doc vectors by cosine similarity to the query."""
    import math

    def norm(v):
        return math.sqrt(sum(x * x for x in v))

    qn = norm(query_vec) or 1.0
    scored = [(sum(a * b for a, b in zip(query_vec, dv))
               / (qn * (norm(dv) or 1.0)), i)
              for i, dv in enumerate(doc_vecs)]
    scored.sort(key=lambda x: -x[0])
    return [i for _, i in scored[:top_n]]


def plan_route(from_ref, to_ref) -> dict | None:
    """Route plan between two places; None when an endpoint is unresolved."""
    from_place = _resolve_ref(from_ref)
    to_place = _resolve_ref(to_ref)
    if from_place is None or to_place is None:
        return None
    return route_planner.plan(from_place, to_place)


def _resolve_ref(ref) -> dict | None:
    """A place id from findPlace, or a raw name, -> a routable place dict."""
    if not ref:
        return None
    ref = str(ref).strip()
    if ref.isdigit():
        p = loaders.POIS_BY_ID.get(ref)
        if p is not None:
            return {"placeId": str(p["poiId"]),
                    "name": _poi_name(p), "lat": p["lat"], "lon": p["lng"],
                    "z": p.get("floor")}
    return find_place(ref)


def _place_of(room: dict) -> dict:
    return {"placeId": str(room["poiId"]), "name": room["title"],
            "lat": room["lat"], "lon": room["lng"], "z": room.get("floorName")}


def _poi_name(poi: dict) -> str:
    return next(iter((poi.get("names") or {}).values()), str(poi.get("poiId")))


# --- payload assembly ---

def _payload(reply: str, speak: bool, trace: list, fastest, covered,
             weather) -> dict:
    """Assemble the response payload; speech only when speak=true."""
    options = None
    chosen = None
    if fastest is not None or covered is not None:
        options = {"fastest": _option(fastest), "covered": _option(covered)}
        chosen = _chosen(reply, covered)
    return {
        "reply": reply,
        "chosen": chosen,
        "options": options,
        "weather": weather,
        "audioUrl": _audio_url(reply) if (speak and reply) else None,
        "trace": trace,
    }


def _chosen(reply: str, covered) -> str:
    """Which option the reply recommended — detected from the model's text
    (the decision itself is the model's)."""
    if covered is None:
        return "fastest"
    r = (reply or "").lower()
    covered_markers = ("covered", "bridge", "dry", "sheltered",
                       "hujan", "basah", "jerebu")
    fastest_markers = ("fastest", "quickest", "shortcut")
    if any(m in r for m in covered_markers) \
            and not any(m in r for m in fastest_markers):
        return "covered"
    return "fastest"


# --- caches ---

def _answer_cache_get(question: str) -> dict | None:
    try:
        data = json.loads(_CACHE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    entry = data.get(question)
    if not isinstance(entry, dict) or not entry.get("reply"):
        return None
    if time.time() - entry.get("at", 0) > _CACHE_TTL_S:
        return None
    return entry


def _answer_cache_put(question: str, payload: dict) -> None:
    """Persist the answer for repeat questions. audioUrl is per-request and
    never cached — a speak=true request re-runs synthesis (disk-cached)."""
    if not question:
        return
    try:
        data = json.loads(_CACHE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        data = {}
    options = payload.get("options") or {}
    data[question] = {
        "at": time.time(),
        "reply": payload["reply"],
        "fastest": options.get("fastest"),
        "covered": options.get("covered"),
        "weather": payload.get("weather"),
    }
    try:
        _CACHE_FILE.write_text(json.dumps(data, indent=1), encoding="utf-8")
    except OSError:
        pass


def _audio_url(reply: str) -> str | None:
    """Synthesize the reply (disk-cached per text) -> /api/audio URL."""
    key = voice_fb.audio_cache_key(reply, _TTS_LANG)
    path = loaders.AUDIO_CACHE_DIR / f"{key}.mp3"
    if not path.exists():
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(ilmu_tts.synthesize(reply, language=_TTS_LANG))
        except Exception:
            return None
    return f"/api/audio?text={quote(reply)}"
