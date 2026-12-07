"""ILMU tool-calling agent for /ask.

One ilmu-v3.1 conversation decides everything: which places the question
mentions, whether the weather matters, and which route option answers best.
The agent loop allows at most 20 chat calls — tool-calling rounds, then the
model must write its final reply — inside a 40 s budget so /ask stays under
the 45 s backend timeout. If the loop ends without reply text but a route
was planned, route_answer builds the reply. To keep calls lean:

- every chat call uses a small max_tokens budget;
- ILMU is called once — any failure falls straight to the prepared answer;
- finished answers (question -> reply) are cached on disk (answer_cache)
  and reused for 10 minutes;
- speech is synthesized only when the request asks for it (speak=true), and
  the audio file is cached per reply text.

Tools exposed to the model:
- findPlace(text) — bge-m3 embeddings + bge-reranker over campus place names
  (app/services/place_finder.py), returning a routable place.
- planRoute(from, to) — route_planner.plan: fastest vs covered options.
- getWeather() — MetMalaysia forecast + warnings.

The model decides covered vs fastest and returns its final answer as JSON:
{"chosen": "covered"|"fastest", "reply": "..."}. When covered is null the
fastest route is already sheltered. The reply is ONE short sentence in plain
English with at most one local word (e.g. "Take the Level 3 bridge to the
Library, +2 min, you'll stay dry. Jom!").
"""

import json
import re
import time

from app import config
from app.clients import ilmu_chat, metmalaysia
from app.services import answer_cache, place_finder, route_answer

# Room for getWeather, findPlace x2, planRoute and the written answer, one
# tool per round as the model tends to do.
_MAX_CHAT_CALLS = 20
_BUDGET_S = 40
_MIN_CALL_S = 3
_MAX_TOKENS = 300

# Route plan and weather captured from the tool rounds of the current run,
# replayed into the payload (and from the answer cache on cache hits).
_state: dict = {}

_SYSTEM_PROMPT = """You are the campus route agent for Monash University
Malaysia (Bandar Sunway campus). Answer a student's question (English, Malay
or rojak) about how to get somewhere on campus, keeping dry when needed.

Use the tools: findPlace for every place or room code mentioned, getWeather
when the weather matters (or the question mentions rain), planRoute for the
resolved endpoints.

Decide covered vs fastest: prefer the covered option when rain or haze is
likely, or the question says hujan/basah/jerebu; when planRoute returns
covered: null, the fastest route is already sheltered — say so.

Then write your final answer as JSON, exactly:
{"chosen": "covered" or "fastest", "reply": "ONE short reply"}
The reply is max ~25 words, plain English, at most one local word (e.g.
"Jom!"), stating the route, the extra minutes for the covered option when
chosen, and a dry/sheltered note when weather makes it matter. No lists, no
headers, no explanation of your steps. Reply with JSON only."""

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

    cached = answer_cache.get(question)
    if cached is not None:
        trace.append({"step": "answer", "source": "cache", "ms": 0})
        return _payload(reply=cached["reply"], speak=speak, trace=trace,
                        chosen=cached.get("chosen"),
                        fastest=cached.get("fastest"),
                        covered=cached.get("covered"),
                        weather=cached.get("weather"),
                        from_place=cached.get("from"),
                        to_place=cached.get("to"))

    messages = [
        {"role": "system", "content": _SYSTEM_PROMPT},
        {"role": "user", "content": question},
    ]
    chosen, reply = None, ""
    started = time.time()
    for round_no in range(1, _MAX_CHAT_CALLS + 1):
        last_round = round_no == _MAX_CHAT_CALLS
        t0 = time.time()
        remaining = _BUDGET_S - (t0 - started)
        if remaining < _MIN_CALL_S:
            break
        try:
            msg = ilmu_chat.chat_with_tools(
                None if last_round else _TOOLS, messages,
                max_tokens=_MAX_TOKENS, timeout=remaining)
        except Exception:
            # a planned route still gets an answer from route_answer below
            if _state.get("fastest") is None and _state.get("covered") is None:
                raise
            break
        messages.append(msg)
        trace.append({"step": "chat", "model": config.CHAT_MODEL,
                      "round": round_no,
                      "tool": [tc["function"]["name"]
                               for tc in msg["tool_calls"]] or None,
                      "ms": round((time.time() - t0) * 1000)})

        if not msg["tool_calls"]:
            chosen, reply = _parse_answer(msg["content"])
            if reply or last_round:
                break
            messages.append({"role": "user", "content": "Answer now please."})
            continue

        if last_round:
            # tool calls on the final round: run them (no fourth chat call),
            # then answer from the route state below.
            for tc in msg["tool_calls"]:
                _run_tool(tc, trace)
            chosen, reply = _parse_answer(msg["content"])
            break

        for tc in msg["tool_calls"]:
            messages.append({
                "role": "tool",
                "tool_call_id": tc["id"],
                "name": tc["function"]["name"],
                "content": json.dumps(_run_tool(tc, trace)),
            })

    if not reply:
        built = route_answer.build(_state.get("weather"), _state.get("fastest"),
                                   _state.get("covered"), _state.get("to"))
        if built is None:
            raise RuntimeError("model returned no reply text")
        chosen, reply = built
        trace.append({"step": "answer", "source": "route-template", "ms": 0})
    elif _state.get("fastest") is None and _state.get("covered") is None             and _state.get("found"):
        # no route was planned, so the model's minutes or shelter claims are guesses
        chosen, reply = None, _no_route_reply(_state["found"], question)
        trace.append({"step": "answer", "source": "no-route", "ms": 0})

    out = _payload(reply=reply, speak=speak, trace=trace, chosen=chosen,
                   fastest=_state.get("fastest"),
                   covered=_state.get("covered"),
                   weather=_state.get("weather"),
                   from_place=_state.get("from"),
                   to_place=_state.get("to"))
    answer_cache.put(question, out)
    return out


def _no_route_reply(found: list, question: str = "") -> str:
    names = _start_first(list(dict.fromkeys(name for name, _ in found)),
                         found, question)
    if len(names) >= 2:
        return f"{names[0]} to {names[1]}. Tap Find route to see the way."
    return (f"Found {names[0]}. Tell me where you are starting from, "
            "or tap Find route to see the way.")


def _start_first(names: list, found: list, question: str) -> list:
    """Put the start before the destination; tool-call order is arbitrary.

    Uses the model's planRoute from/to when it made one, else where each
    place sits in the question around the word "from". Unknown keeps order.
    """
    if len(names) < 2:
        return names
    queries = {}
    for name, text in found:
        queries.setdefault(name, set()).update({name.lower(), text.lower()})

    def is_(name, arg):
        return bool(arg) and str(arg).strip().lower() in queries[name]

    start, dest = _state.get("asked_from"), _state.get("asked_to")
    for name in names:
        if is_(name, start):
            return [name] + [n for n in names if n != name]
    for name in names:
        if is_(name, dest):
            return [n for n in names if n != name] + [name]

    q = question.lower()

    def pos(name):
        hits = [q.find(t) for t in queries[name] if t and q.find(t) >= 0]
        return min(hits) if hits else -1

    m = re.search(r"from", q)
    if m:
        after = [n for n in names if pos(n) >= m.end()]
        if after:
            first = min(after, key=pos)
            return [first] + [n for n in names if n != first]
        before = [n for n in names if 0 <= pos(n) < m.start()]
        if before:
            return [n for n in names if n not in before] + before
        return names
    if all(pos(n) >= 0 for n in names):
        return sorted(names, key=pos)
    return names


def _parse_answer(content: str | None) -> tuple[str | None, str]:
    """The model's final answer must be JSON {"chosen": ..., "reply": ...}.

    chosen is used directly. On invalid JSON the weather decides: covered
    when it is rain or haze, else fastest. A missing chosen with a valid
    reply keeps chosen null (no route plan was made).
    """
    text = (content or "").strip()
    try:
        # tolerate markdown fences around the JSON
        m = re.search(r"\{.*\}", text, re.DOTALL)
        data = json.loads(m.group(0) if m else text)
    except (json.JSONDecodeError, ValueError):
        data = None
    if isinstance(data, dict) and data.get("reply"):
        return data.get("chosen") or None, str(data["reply"]).strip()
    weather = _state.get("weather") or {}
    condition = (weather.get("forecast") or {}).get("condition")
    chosen = "covered" if condition in ("rain", "haze") else "fastest"
    return chosen, text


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
            result, model = place_finder.find_place(str(args.get("text", ""))), \
                config.EMBED_MODEL
        elif name == "planRoute":
            result, model = place_finder.plan_route(args.get("from"),
                                                    args.get("to")), \
                "route_planner"
        elif name == "getWeather":
            result, model = metmalaysia.weather_now(), "metmalaysia"
        else:
            return {"error": f"unknown tool {name}"}
    except Exception as e:
        return {"error": str(e)[:200]}
    trace.append({"step": "tool", "model": model, "tool": name,
                  "ms": round((time.time() - t0) * 1000)})
    if name == "planRoute":
        _state["asked_from"] = args.get("from")
        _state["asked_to"] = args.get("to")
    if name == "planRoute" and result:
        _state["fastest"] = result.get("fastest")
        _state["covered"] = result.get("covered")
        _state["from"] = result.get("from")
        _state["to"] = result.get("to")
    if name == "findPlace" and isinstance(result, dict) and result.get("name"):
        _state.setdefault("found", []).append(
            (result["name"], str(args.get("text", ""))))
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


# --- payload assembly ---

def _payload(reply: str, speak: bool, trace: list, chosen, fastest, covered,
             weather, from_place=None, to_place=None) -> dict:
    """Assemble the response payload; speech only when speak=true."""
    options = None
    if chosen == "covered" and covered is None:
        chosen = "fastest"        # covered: null -> fastest is sheltered
    if fastest is not None or covered is not None:
        options = {"fastest": fastest, "covered": covered}
    else:
        chosen = None             # no route plan -> no choice to report
    return {
        "reply": reply,
        "chosen": chosen,
        "options": options,
        "from": from_place,
        "to": to_place,
        "weather": weather,
        "audioUrl": answer_cache.audio_url(reply) if (speak and reply) else None,
        "trace": trace,
    }
