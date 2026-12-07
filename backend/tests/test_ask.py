"""Tests for POST /ask: ILMU tool-calling agent, weather-aware routing,
prepared demo case, honest failures.

All ILMU (chat, embeddings, rerank, ASR, TTS), MetMalaysia and MazeMap calls
are mocked — no network in tests, no real ILMU credit.
"""

import json

import pytest

from app.services import agent, answer_cache, place_finder, route_planner

WAV_BYTES = b"RIFF0000WAVEfmt "  # tiny non-valid header; client is stubbed

FORECAST_RAIN = {
    "location": {"location_id": "Tn077", "location_name": "Subang Jaya"},
    "date": "2026-12-04", "morning_forecast": "Tiada Hujan",
    "afternoon_forecast": "Ribut petir", "night_forecast": "Tiada Hujan",
    "summary_forecast": "Ribut petir", "summary_when": "Petang",
    "min_temp": 24, "max_temp": 33,
}
FORECAST_CLEAR = dict(FORECAST_RAIN, afternoon_forecast="Tiada Hujan",
                      summary_forecast="Tiada Hujan")
FORECAST_HAZE = dict(FORECAST_RAIN, afternoon_forecast="Berjerebu",
                     summary_forecast="Berjerebu")

REPLY_COVERED = ("Take the Level 3 covered bridge to the Library, +2 min, "
                 "you'll stay dry. Jom!")
REPLY_FASTEST = "Fastest route to the Library, 2 min."
REPLY_FASTEST_SHELTERED = "Fastest route to the Library, 2 min, already sheltered."


@pytest.fixture(autouse=True)
def isolated_caches(monkeypatch, tmp_path):
    """route_planner and agent caches are on disk — start each test cold,
    and keep synthesized audio out of the repo's audio_cache dir."""
    from app.data import loaders
    monkeypatch.setattr(route_planner, "CACHE_FILE", tmp_path / "route_cache.json")
    monkeypatch.setattr(route_planner, "_cache", {})
    monkeypatch.setattr(answer_cache, "CACHE_FILE", tmp_path / "agent_cache.json")
    monkeypatch.setattr(place_finder, "_query_cache", {})
    monkeypatch.setattr(place_finder, "_corpus_vectors", [])
    monkeypatch.setattr(place_finder, "_corpus", None)
    monkeypatch.setattr(agent, "_state", {})
    monkeypatch.setattr(loaders, "AUDIO_CACHE_DIR", tmp_path / "audio")
    yield


@pytest.fixture
def weather(monkeypatch):
    """Mock MetMalaysia calls; tests set the forecast entry via .set()."""
    state = {"entry": FORECAST_RAIN, "warnings": []}

    def fake_weather_now():
        return {"forecast": _forecast_from(state["entry"]),
                "warnings": state["warnings"]}

    def _forecast_from(entry):
        # run the client's own parsing on a canned API entry
        from app.clients import metmalaysia as mm
        entries = [entry]
        today = entry["date"]
        e = next((x for x in entries if x.get("date") == today), entries[0])
        text = e.get("afternoon_forecast") or e.get("summary_forecast") or ""
        return {"location": "Subang Jaya", "date": e["date"], "text": text,
                "condition": mm.classify(text), "minTempC": e.get("min_temp"),
                "maxTempC": e.get("max_temp"),
                "source": "MET Malaysia via data.gov.my"}

    monkeypatch.setattr(agent.metmalaysia, "weather_now", fake_weather_now)
    state["set"] = lambda entry: state.update(entry=entry)
    return state


@pytest.fixture
def mazemap_paths(monkeypatch):
    """Deterministic MazeMap mock: direct path is open-air, bridge-door legs
    are indoor (same shape as the planner tests, two bridge doors)."""
    from app.data.loaders import COVERED
    doors = {(d["lat"], d["lon"]) for b in COVERED
             for d in (b["endA"], b["endB"])}

    def fake_get_path(slat, slon, sz, tlat, tlon, tz):
        if (tlat, tlon) in doors:
            return [route_planner.mazemap._segment(
                {"geometry": {"type": "LineString",
                              "coordinates": [[slon, slat], [tlon, tlat]]},
                 "properties": {"m": 10.0, "timeEstimateSeconds": 12,
                                "z": int(sz), "buildingId": 4128}})]
        return [
            route_planner.mazemap._segment(
                {"geometry": {"type": "LineString",
                              "coordinates": [[101.600302, 3.063930],
                                              [101.600320, 3.063922]]},
                 "properties": {"m": 8.0, "timeEstimateSeconds": 10, "z": 3,
                                "buildingId": None}}),
            route_planner.mazemap._segment(
                {"geometry": {"type": "LineString",
                              "coordinates": [[slon, slat], [tlon, tlat]]},
                 "properties": {"m": 12.0, "timeEstimateSeconds": 15, "z": 3,
                                "buildingId": None}}),
        ]

    monkeypatch.setattr(route_planner.mazemap, "getPath", fake_get_path)
    return fake_get_path


class ScriptedModel:
    """Fake ilmu-v3.1: serves scripted tool-calling turns per question.

    Rounds are dicts: {"tools": [(name, args), ...]} or {"reply": "..."}.
    Recordings land in self.messages for assertion.
    """

    def __init__(self, script, question_replies=None):
        self.script = script            # list of turns (rounds)
        self.turn = 0
        self.calls = 0
        self.messages = []

    def __call__(self, tools, messages, max_tokens=200, timeout=None):
        self.calls += 1
        self.messages = messages
        assert max_tokens <= 300          # small token budget
        if tools is None:
            assert self.turn < len(self.script)
        turn = self.script[min(self.turn, len(self.script) - 1)]
        self.turn += 1
        if "reply" in turn:
            return {"role": "assistant", "content": turn["reply"],
                    "tool_calls": []}
        tool_calls = [{
            "id": f"call_{i}",
            "type": "function",
            "function": {"name": name, "arguments": json.dumps(args)},
        } for i, (name, args) in enumerate(turn["tools"])]
        return {"role": "assistant", "content": None,
                "tool_calls": tool_calls}


@pytest.fixture
def model(monkeypatch):
    """Swap the ILMU chat client for a ScriptedModel; tests set .script."""
    holder = {"model": None}

    def make(script):
        holder["model"] = ScriptedModel(script)
        monkeypatch.setattr(agent.ilmu_chat, "chat_with_tools",
                            holder["model"])
        return holder["model"]

    make.script = None
    return make


@pytest.fixture
def embeddings(monkeypatch):
    """Mock bge-m3 embed + bge-reranker: deterministic vectors and ranks.

    Corpus vectors encode a simple pattern so cosine puts 'Library Learning
    & Commons' on top for library-ish queries; rerank picks the best
    shortlist name by token overlap.
    """
    state = {"queries": [], "rerank_calls": [], "prefer": None}
    monkeypatch.setattr(place_finder.config, "API_KEY", "test-key")

    def fake_embed(texts):
        state["queries"].extend(texts)
        # library-ish text -> [1,1,0,0]; everything else -> [0,0,1,1] —
        # non-parallel so cosine actually separates them
        return [[1.0, 1.0, 0.0, 0.0] if "librar" in t.lower()
                else [0.0, 0.0, 1.0, 1.0] for t in texts]

    def fake_rerank(query, documents, top_n=None, return_documents=False):
        state["rerank_calls"].append((query, list(documents)))
        prefer = state["prefer"]
        if prefer:
            match = next((d for d in documents if prefer in d), None)
            if match is not None:
                return [{"index": documents.index(match),
                         "relevance_score": 0.9}]
        if documents:
            return [{"index": 0, "relevance_score": 0.02}]  # below threshold
        return []

    monkeypatch.setattr(place_finder.ilmu_embed, "embed", fake_embed)
    monkeypatch.setattr(place_finder.ilmu_embed, "rerank", fake_rerank)
    return state


@pytest.fixture
def tts(monkeypatch):
    """Mock ILMU TTS synthesis -> canned mp3 bytes."""
    state = {"calls": []}

    def fake_synthesize(text, voice="voice_1", language="en",
                        speed=1.0, response_format="mp3"):
        state["calls"].append(text)
        return b"mp3-bytes"

    monkeypatch.setattr(answer_cache.ilmu_tts, "synthesize", fake_synthesize)
    return state


def _json_reply(chosen, text):
    """The final answer the model must produce: {"chosen": ..., "reply": ...}."""
    return json.dumps({"chosen": chosen, "reply": text})


def _get_trace(body, step):
    return next(t for t in body["trace"] if t["step"] == step)


def _lib_route_script():
    """A full happy-path conversation: find both places, check the weather,
    plan the route, then answer."""
    return [
        {"tools": [("findPlace", {"text": "Auditorium 2"})]},
        {"tools": [("getWeather", {}),
                   ("planRoute", {"from": "Auditorium 2", "to": "Library"})]},
        {"reply": _json_reply("covered", REPLY_COVERED)},
    ]


# --- the agent pipeline ---

def test_ask_rain_chooses_covered(client, weather, mazemap_paths, model,
                                  embeddings, tts):
    m = model(_lib_route_script())
    r = client.post("/ask", data={"text": "Hujan, how to go Library tak basah?"})
    assert r.status_code == 200
    body = r.json()
    assert "fallback" not in body          # fully live pipeline, no fallback
    assert body["reply"] == REPLY_COVERED
    assert body["chosen"] == "covered"
    covered_via = (body["options"]["covered"]["via"] or {})
    assert "bridge" in covered_via["name"].lower()
    # full options (same shape as GET /route): segments + endpoints
    assert body["options"]["fastest"]["segments"]
    assert body["options"]["covered"]["segments"]
    assert body["options"]["fastest"]["minutes"] >= 1
    assert body["from"]["placeId"] == "1000776049"
    assert body["to"]["placeId"] == "1000774330"
    assert body["weather"]["forecast"]["condition"] == "rain"
    assert body["audioUrl"] is None        # speak not requested
    assert tts["calls"] == []              # no synthesis without speak=true
    # agent trace: heard -> chat -> tool -> chat -> answer
    steps = [t["step"] for t in body["trace"]]
    assert steps[0] == "heard"
    assert steps.count("chat") == 3        # 2 tool rounds + final reply
    assert m.calls == 3


def test_ask_clear_chooses_fastest(client, weather, mazemap_paths, model,
                                   embeddings, tts):
    weather["set"](FORECAST_CLEAR)
    script = [
        {"tools": [("getWeather", {}),
                   ("planRoute", {"from": "Auditorium 2", "to": "Library"})]},
        {"reply": _json_reply("fastest", REPLY_FASTEST)},
    ]
    model(script)
    r = client.post("/ask", data={"text": "How to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body["chosen"] == "fastest"
    assert body["reply"] == REPLY_FASTEST
    assert body["options"]["covered"] is not None   # options are still both there
    assert body["weather"]["forecast"]["condition"] == "clear"


def test_ask_haze_chooses_covered(client, weather, mazemap_paths, model,
                                  embeddings, tts):
    weather["set"](FORECAST_HAZE)
    model([
        {"tools": [("getWeather", {}),
                   ("planRoute", {"from": "Auditorium 2", "to": "Library"})]},
        {"reply": _json_reply("covered", REPLY_COVERED)},
    ])
    r = client.post("/ask", data={"text": "Jerebu, how to go Library?"})
    body = r.json()
    assert body["weather"]["forecast"]["condition"] == "haze"
    assert body["chosen"] == "covered"


def test_ask_covered_null_answer_is_fastest(client, weather, model,
                                            embeddings, tts, monkeypatch):
    """covered: null in the plan -> chosen is forced to fastest even when
    the model says covered."""
    embeddings["prefer"] = "Auditorium 2"
    monkeypatch.setattr(route_planner, "plan", lambda f, t: {
        "source": "test", "fastest": {"minutes": 2, "openMetres": 0.0},
        "covered": None})
    model([
        {"tools": [("planRoute", {"from": "Auditorium 2", "to": "Library"})]},
        {"reply": _json_reply("covered", REPLY_FASTEST_SHELTERED)},
    ])
    r = client.post("/ask", data={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body["options"]["covered"] is None
    assert body["chosen"] == "fastest"
    assert "already sheltered" in body["reply"]


def test_parse_answer_uses_model_json():
    """The model's final JSON {"chosen", "reply"} is used directly."""
    covered = {"minutes": 3, "via": "bridge"}
    agent._state["fastest"] = covered
    agent._state["covered"] = covered

    chosen, reply = agent._parse_answer(
        _json_reply("covered", REPLY_COVERED))
    assert chosen == "covered"
    assert reply == REPLY_COVERED

    chosen, reply = agent._parse_answer(
        _json_reply("fastest", REPLY_FASTEST))
    assert chosen == "fastest"


def test_parse_answer_invalid_json_falls_back_to_weather():
    """Invalid JSON -> weather decides: covered on rain/haze, else fastest;
    the raw text becomes the reply."""
    agent._state["weather"] = {"forecast": {"condition": "rain"}}
    chosen, reply = agent._parse_answer("Take the bridge, you'll stay dry.")
    assert chosen == "covered"
    assert reply == "Take the bridge, you'll stay dry."

    agent._state["weather"] = {"forecast": {"condition": "clear"}}
    chosen, _ = agent._parse_answer("no json at all {broken")
    assert chosen == "fastest"

    agent._state.clear()
    chosen, _ = agent._parse_answer("no weather, no json")
    assert chosen == "fastest"


def test_ask_speak_returns_audio_url(client, weather, mazemap_paths, model,
                                     embeddings, tts, tmp_path):
    model(_lib_route_script())
    r = client.post("/ask",
                    data={"text": "Hujan, how to go Library tak basah?",
                          "speak": "true"})
    assert r.status_code == 200
    body = r.json()
    assert body["audioUrl"] is not None
    assert body["audioUrl"].startswith("/api/audio?text=")
    assert tts["calls"] == [REPLY_COVERED]   # synthesized once, cached per text
    # second identical request: answer served from cache, no new synthesis
    r2 = client.post("/ask",
                     data={"text": "Hujan, how to go Library tak basah?",
                           "speak": "true"})
    assert r2.json()["audioUrl"] == body["audioUrl"]
    assert len(tts["calls"]) == 1


def test_ask_answer_cached_no_new_chat_calls(client, weather, mazemap_paths,
                                             model, embeddings, tts):
    """A repeated question is served from the answer cache — zero ILMU chat
    calls the second time."""
    m = model(_lib_route_script())
    q = {"text": "Hujan, how to go Library tak basah?"}
    r1 = client.post("/ask", data=q)
    assert r1.status_code == 200
    assert m.calls == 3
    r2 = client.post("/ask", data=q)
    assert r2.status_code == 200
    assert m.calls == 3                      # no additional chat calls
    assert _get_trace(r2.json(), "answer")["source"] == "cache"
    assert r2.json()["reply"] == r1.json()["reply"]


def test_ask_max_twenty_chat_calls(client, weather, mazemap_paths, model,
                                embeddings, tts):
    """The model keeps requesting tools — the loop still stops at 20 calls
    (and with no route planned, the answer is an honest ok=false)."""
    m = model([{"tools": [("getWeather", {})]}] * 25)
    r = client.post("/ask", data={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    assert m.calls == 20
    body = r.json()
    assert body.get("ok") is False


def test_ask_audio_question(client, weather, mazemap_paths, model,
                            embeddings, tts, monkeypatch):
    from app.routes import ask as ask_route
    monkeypatch.setattr(ask_route.ilmu_asr, "transcribe",
                        lambda *a, **k: "Hujan, how to go Library tak basah?")
    model(_lib_route_script())
    r = client.post("/ask", files={"audio": ("clip.webm", WAV_BYTES,
                                             "audio/webm")})
    assert r.status_code == 200
    body = r.json()
    assert _get_trace(body, "heard")["input"] == "audio"
    assert body["chosen"] == "covered"


def test_ask_unknown_place_no_options(client, weather, mazemap_paths, model,
                                      embeddings, tts):
    """Endpoints unresolved -> no options, model answers plainly."""
    model([
        {"tools": [("findPlace", {"text": "Narnia"})]},
        {"reply": _json_reply(
            None, "Which place do you mean? I know Auditorium, Library, "
                  "B4-B6, Canteen.")},
    ])
    r = client.post("/ask", data={"text": "Where is Narnia?"})
    assert r.status_code == 200
    body = r.json()
    assert body["options"] is None
    assert "Which place" in body["reply"]
    assert body["chosen"] is None


# --- prepared demo case (Library from Aud 2) ---

def test_ask_prepared_library_from_aud2(client, model, embeddings, tts):
    """The demo question (Library from Aud 2, rain) -> prepared answer with
    source: prepared and zero ILMU chat calls."""
    m = model([{"reply": "should never be used"}])   # any script: must not run
    r = client.post("/ask",
                    data={"text": "Hujan, from Aud 2 how to go Library tak basah?"})
    assert r.status_code == 200
    body = r.json()
    assert body["source"] == "prepared"
    assert body["chosen"] == "covered"
    assert "stay dry" in body["reply"]
    covered_via = (body["options"]["covered"]["via"] or {})
    assert "bridge" in covered_via["name"].lower()
    # full prepared route: fastest + covered options with segments, plus the
    # endpoints, same shape as GET /route
    assert body["options"]["fastest"]["segments"]
    assert body["options"]["covered"]["segments"]
    assert body["from"]["placeId"] == "1000776049"
    assert body["to"]["placeId"] == "1000774330"
    assert m.calls == 0                       # no ILMU call at all
    assert _get_trace(body, "answer")["source"] == "prepared"


def test_ask_prepared_question_long_voice_form(client, model, embeddings, tts):
    """The long spoken form of the demo question also matches."""
    model([{"reply": "never used"}])
    q = ("Hujan, from Aud 2 how to go Library tak basah without melting "
         "under the hot sun and without climbing any stairs at all today "
         "please and thank you very much friend")
    r = client.post("/ask", data={"text": q})
    assert r.status_code == 200
    assert r.json()["source"] == "prepared"


def test_ask_prepared_question_audio(client, model, embeddings, tts, monkeypatch):
    """The demo question by voice: transcribed, then answered prepared."""
    from app.routes import ask as ask_route
    monkeypatch.setattr(ask_route.ilmu_asr, "transcribe",
                        lambda *a, **k: "Hujan, from Aud 2 how to go Library tak basah?")
    model([{"reply": "never used"}])
    r = client.post("/ask", files={"audio": ("clip.webm", WAV_BYTES,
                                             "audio/webm")})
    assert r.status_code == 200
    body = r.json()
    assert body["source"] == "prepared"
    assert _get_trace(body, "heard")["input"] == "audio"


def test_ask_library_question_without_aud2_is_not_prepared(client, weather,
                                                           mazemap_paths,
                                                           model, embeddings,
                                                           tts):
    """'How to go Library' with no Aud 2 -> real ILMU agent, not the
    prepared answer (the frontend resolveStart supplies the origin)."""
    model([
        {"tools": [("getWeather", {}),
                   ("planRoute", {"from": "Auditorium 2", "to": "Library"})]},
        {"reply": _json_reply("covered", REPLY_COVERED)},
    ])
    r = client.post("/ask", data={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body.get("source") != "prepared"
    assert body["reply"] == REPLY_COVERED


# --- honest failures (no faked answers on ILMU failure) ---

def test_ask_ilmu_failure_is_honest(client, weather, mazemap_paths, model,
                                    embeddings, tts, monkeypatch):
    """ILMU chat down -> HTTP 200 {ok: false, message}, no reply/options."""
    def boom(*a, **k):
        raise RuntimeError("ilmu down")
    monkeypatch.setattr(agent.ilmu_chat, "chat_with_tools", boom)
    r = client.post("/ask", data={"text": "How do I get to the Canteen?"})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is False
    assert body["message"]
    assert "reply" not in body and "options" not in body
    assert _get_trace(body, "failed")["reason"] == "ilmu-unavailable"


def test_ask_weather_failure_model_answers_without_weather(client, mazemap_paths,
                                                            model, embeddings,
                                                            tts, monkeypatch):
    """MetMalaysia down -> the tool returns an error to the model, which
    still answers; weather stays null (never a hard 5xx)."""
    monkeypatch.setattr(agent.metmalaysia, "weather_now",
                        lambda: (_ for _ in ()).throw(RuntimeError("down")))
    model([
        {"tools": [("getWeather", {}), ("planRoute", {"from": "Auditorium 2",
                                                      "to": "Library"})]},
        {"reply": _json_reply("covered", REPLY_COVERED)},
    ])
    r = client.post("/ask", data={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert "fallback" not in body
    assert body["weather"] is None
    assert body["reply"] == REPLY_COVERED


def test_ask_mazemap_failure_model_answers_without_route(client, weather,
                                                          model, embeddings,
                                                          tts, monkeypatch):
    """MazeMap down -> the tool returns an error to the model, which still
    answers (no options, never a hard 5xx)."""
    def boom(*a, **k):
        raise RuntimeError("mazemap down")
    monkeypatch.setattr(route_planner.mazemap, "getPath", boom)
    model(_lib_route_script())
    r = client.post("/ask", data={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert "fallback" not in body
    assert body["options"] is None
    # no route was planned, so the model's route claims are not shown
    assert "tap Find route" in body["reply"]


def test_ask_no_route_reply_is_fixed_sentence(client, weather, mazemap_paths,
                                              model, embeddings, tts):
    model([
        {"tools": [("findPlace", {"text": "Auditorium 2"}),
                   ("findPlace", {"text": "6304"})]},
        {"reply": _json_reply("fastest", "4 minutes, already sheltered!")},
    ])
    body = client.post("/ask", data={"text": "how to go 6304 from Aud 2"}).json()
    assert body["reply"] == "Auditorium 2 to 6304. Tap Find route to see the way."
    assert body["chosen"] is None
    assert body["options"] is None


def test_ask_one_place_no_route_asks_for_start(client, weather, mazemap_paths,
                                               model, embeddings, tts):
    model([
        {"tools": [("findPlace", {"text": "6304"})]},
        {"reply": _json_reply("fastest", "3 minutes, stay dry!")},
    ])
    body = client.post("/ask", data={"text": "how to go 6304"}).json()
    assert body["reply"].startswith("Found 6304. Tell me where you are starting")
    assert "minute" not in body["reply"]


def test_ask_requires_input(client):
    assert client.post("/ask").status_code == 400
    assert client.post("/ask", data={"text": ""}).status_code == 400
    assert client.post("/ask", data={"text": "x" * 3000}).status_code == 413


def test_ask_rejects_non_audio_upload(client):
    r = client.post("/ask", files={"audio": ("x.txt", b"hi", "text/plain")})
    assert r.status_code == 415


# --- findPlace: embeddings + rerank over place names ---

def test_find_place_exact_room_code():
    place = place_finder.find_place("6304")
    assert place is not None
    assert place["placeId"] and place["lat"] and place["lon"]


def test_find_place_exact_name():
    place = place_finder.find_place("Auditorium 2")
    assert place is not None
    assert "Auditorium" in place["name"]


def test_find_place_rerank_picks_library(embeddings):
    """Rojak phrasing resolved via embeddings + reranker over place names."""
    embeddings["prefer"] = "Library"
    place = place_finder.find_place("library tak basah")
    assert place is not None
    assert "Library" in place["name"]
    assert any("librar" in q.lower() for q in embeddings["queries"])
    assert embeddings["rerank_calls"]     # the reranker actually ran


def test_find_place_unknown_returns_none(monkeypatch, embeddings):
    """No exact match, and rerank finds nothing relevant -> None."""
    monkeypatch.setattr(place_finder.ilmu_embed, "rerank",
                        lambda q, d, top_n=None, return_documents=False: [])
    assert place_finder.find_place("the moon") is None


def test_find_place_low_relevance_rejected(monkeypatch, embeddings):
    """Below-threshold rerank scores resolve to None, not a guess."""
    def low(query, documents, top_n=None, return_documents=False):
        return [{"index": 0, "relevance_score": 0.05}]
    monkeypatch.setattr(place_finder.ilmu_embed, "rerank", low)
    assert place_finder.find_place("library tak basah") is None


def test_find_place_embed_failure_uses_lexical_fallback(monkeypatch,
                                                         embeddings):
    """Embedding call down -> lexical shortlist keeps findPlace working."""
    def boom(texts):
        raise RuntimeError("embed down")
    monkeypatch.setattr(place_finder.ilmu_embed, "embed", boom)
    place = place_finder.find_place("library")
    assert place is not None
    assert "Library" in place["name"]


# --- MetMalaysia client unit tests (classify + parse, no network) ---

def test_metmalaysia_classify():
    from app.clients import metmalaysia as mm
    assert mm.classify("Ribut petir") == "rain"
    assert mm.classify("Hujan di beberapa tempat") == "rain"
    assert mm.classify("Tiada Hujan") == "clear"       # negation checked first
    assert mm.classify("Berjerebu") == "haze"
    assert mm.classify("") == "clear"
    assert mm.classify(None) == "clear"


def test_metmalaysia_forecast_parse(monkeypatch):
    from app.clients import metmalaysia as mm
    mm._cache["forecast"] = None
    captured = {}

    def fake_get(url, params=None, timeout=None):
        captured["url"], captured["params"] = url, params
        class R:
            def raise_for_status(self): pass
            def json(self): return [dict(FORECAST_RAIN)]
        return R()

    monkeypatch.setattr(mm.requests, "get", fake_get)
    f = mm.current_forecast()
    assert captured["params"]["contains"] == "Subang Jaya@location__location_name"
    assert f["location"] == "Subang Jaya"
    assert f["condition"] in ("rain", "clear")   # time-of-day dependent
    assert f["source"] == "MET Malaysia via data.gov.my"


def test_metmalaysia_forecast_cached(monkeypatch):
    from app.clients import metmalaysia as mm
    mm._cache["forecast"] = None
    calls = []

    def fake_get(url, params=None, timeout=None):
        calls.append(url)
        class R:
            def raise_for_status(self): pass
            def json(self): return [dict(FORECAST_RAIN)]
        return R()

    monkeypatch.setattr(mm.requests, "get", fake_get)
    mm.current_forecast()
    mm.current_forecast()
    assert len(calls) == 1        # second call served from the 10-min cache


def test_metmalaysia_warning_filters_active_and_selangor(monkeypatch):
    from app.clients import metmalaysia as mm
    from datetime import datetime, timedelta

    def iso(dt):
        return dt.isoformat()

    now = datetime.now()
    entries = [
        # active + mentions Selangor -> kept
        {"warning_issue": {"issued": iso(now), "title_en": "Thunderstorms Warning"},
         "valid_from": iso(now), "valid_to": iso(now + timedelta(hours=12)),
         "heading_en": "THUNDERSTORM WARNING", "text_en":
         "Thunderstorms over the waters of Selangor until 1:00 AM"},
        # expired + mentions Selangor -> dropped
        {"warning_issue": {"issued": iso(now), "title_en": "Old"},
         "valid_from": iso(now - timedelta(days=2)),
         "valid_to": iso(now - timedelta(days=1)),
         "heading_en": "OLD", "text_en": "Selangor Selangor Selangor"},
        # active but only other states -> dropped
        {"warning_issue": {"issued": iso(now), "title_en": "Far away"},
         "valid_from": iso(now), "valid_to": iso(now + timedelta(days=2)),
         "heading_en": "SABAH", "text_en": "Waters of Sabah"},
    ]

    def fake_get(url, params=None, timeout=None):
        class R:
            def raise_for_status(self): pass
            def json(self): return entries
        return R()

    monkeypatch.setattr(mm.requests, "get", fake_get)
    warnings = mm.active_warnings()
    assert len(warnings) == 1
    assert warnings[0]["title"] == "Thunderstorms Warning"
    assert "Selangor" in warnings[0]["text"]


def test_metmalaysia_failure_raises(monkeypatch):
    from app.clients import metmalaysia as mm
    mm._cache["forecast"] = None

    def fake_get(url, params=None, timeout=None):
        class R:
            def raise_for_status(self): pass
            def json(self): return []
        return R()

    monkeypatch.setattr(mm.requests, "get", fake_get)
    with pytest.raises(RuntimeError):
        mm.current_forecast()


# --- one tool per round: the final round still asks for planRoute ---

def _one_tool_per_round_script():
    return [
        {"tools": [("getWeather", {})]},
        {"tools": [("findPlace", {"text": "Library"})]},
        {"tools": [("planRoute", {"from": "Auditorium 2", "to": "Library"})]},
    ]


def test_ask_three_tool_rounds_then_model_reply(
        client, weather, mazemap_paths, model, embeddings, tts):
    script = _one_tool_per_round_script() + [
        {"reply": _json_reply("covered", REPLY_COVERED)}]
    m = model(script)
    r = client.post("/ask", data={"text": "Hujan, how to go Library tak basah?"})
    body = r.json()
    assert m.calls == 4
    assert body["chosen"] == "covered"
    assert body["reply"] == REPLY_COVERED
    assert body["options"]["covered"]["segments"]


def test_ask_model_never_writes_text_answers_from_route_rain(
        client, weather, mazemap_paths, model, embeddings, tts):
    m = model(_one_tool_per_round_script() + [{"reply": ""}])
    r = client.post("/ask", data={"text": "Hujan, how to go Library tak basah?"})
    body = r.json()
    assert body.get("ok") is not False
    assert m.calls <= 20
    assert body["chosen"] == "covered"
    assert body["options"]["covered"]["segments"]
    assert body["reply"].startswith("Hujan now. Take the covered way to")
    assert _get_trace(body, "answer")["source"] == "route-template"


def test_ask_model_never_writes_text_answers_from_route_clear(
        client, weather, mazemap_paths, model, embeddings, tts):
    weather["set"](FORECAST_CLEAR)
    model(_one_tool_per_round_script() + [{"reply": ""}])
    body = client.post("/ask", data={"text": "how to go Library?"}).json()
    assert body["chosen"] == "fastest"
    assert body["reply"].startswith("Take the fastest way to")


def test_ask_no_route_and_no_reply_still_fails(
        client, weather, mazemap_paths, model, embeddings, tts):
    model([{"tools": [("getWeather", {})]}])
    body = client.post("/ask", data={"text": "how to go Library?"}).json()
    assert body["ok"] is False


def test_ask_no_route_names_start_first(client, weather, mazemap_paths,
                                        model, embeddings, tts):
    model([
        {"tools": [("findPlace", {"text": "Library"}),
                   ("findPlace", {"text": "6304"})]},
        {"reply": _json_reply("fastest", "5 minutes!")},
    ])
    body = client.post("/ask", data={
        "text": "how do I get from the Library to room 6304"}).json()
    assert body["reply"].startswith("Library Learning & Commons to 6304.")


def test_ask_no_route_reversed_tool_order_keeps_start_first(
        client, weather, mazemap_paths, model, embeddings, tts):
    model([
        {"tools": [("findPlace", {"text": "6304"}),
                   ("findPlace", {"text": "Library"})]},
        {"reply": _json_reply("fastest", "5 minutes!")},
    ])
    body = client.post("/ask", data={
        "text": "how do I get from the Library to room 6304"}).json()
    assert body["reply"].startswith("Library Learning & Commons to 6304.")


def test_ask_no_route_order_without_from_follows_question(
        client, weather, mazemap_paths, model, embeddings, tts):
    model([
        {"tools": [("findPlace", {"text": "6307"}),
                   ("findPlace", {"text": "Library"})]},
        {"reply": _json_reply("fastest", "5 minutes!")},
    ])
    body = client.post("/ask", data={"text": "Library to 6307?"}).json()
    assert body["reply"].startswith("Library Learning & Commons to 6307")
    assert "M6307" not in body["reply"]


def test_ask_one_place_no_route_names_it(client, weather, mazemap_paths,
                                         model, embeddings, tts):
    model([
        {"tools": [("findPlace", {"text": "Library"})]},
        {"reply": _json_reply("fastest", "2 minutes!")},
    ])
    body = client.post("/ask", data={"text": "where is the Library"}).json()
    assert body["reply"].startswith("Found Library Learning & Commons.")
