"""Tests for POST /ask: agent pipeline, weather-aware routing, fallbacks.

All ILMU, MetMalaysia and MazeMap calls are mocked — no network in tests.
"""

import pytest

from app.services import route_planner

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


@pytest.fixture(autouse=True)
def isolated_route_cache(monkeypatch, tmp_path):
    """route_planner caches per (from, to) — start each test cold."""
    monkeypatch.setattr(route_planner, "CACHE_FILE", tmp_path / "route_cache.json")
    monkeypatch.setattr(route_planner, "_cache", {})
    yield


@pytest.fixture
def weather(monkeypatch):
    """Mock MetMalaysia calls; tests set the forecast entry via .set()."""
    state = {"entry": FORECAST_RAIN, "warnings": []}

    def fake_weather_now():
        from app.clients import metmalaysia as mm
        mm._cache["forecast"] = None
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

    import app.routes.ask as ask_route
    monkeypatch.setattr(ask_route.metmalaysia, "weather_now", fake_weather_now)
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


@pytest.fixture
def ilmu_places(monkeypatch):
    """ILMU chat 'understand' step returns from/to for the demo question."""
    import app.routes.ask as ask_route

    def fake_chat(prompt, max_tokens=2000, trace=None, step="chat"):
        question = prompt.split("Question:")[-1]
        if "Library" in question:
            return '{"from": "Auditorium 2", "to": "Library"}'
        return '{"from": null, "to": null}'

    monkeypatch.setattr(ask_route.ilmu_chat, "chat", fake_chat)
    return fake_chat


def _get_trace(body, step):
    return next(t for t in body["trace"] if t["step"] == step)


def test_ask_text_rain_recommends_covered(client, weather, mazemap_paths,
                                          ilmu_places):
    r = client.post("/ask", data={"text": "Hujan, how to go Library tak basah?"})
    assert r.status_code == 200
    body = r.json()
    assert "fallback" not in body          # fully live pipeline, no fallback
    assert body["route"]["recommended"] == "covered"
    assert body["route"]["via"]["id"] == "bridge-b6a-b7-l3"
    assert "stay dry" in body["reply"] and "Jom!" in body["reply"]
    assert body["weather"]["forecast"]["condition"] == "rain"
    # agent trace: heard -> understand -> weather -> route
    steps = [t["step"] for t in body["trace"]]
    assert steps == ["heard", "understand", "weather", "route"]
    assert body["route"]["fromPlaceId"] == "1000776049"   # Auditorium 2
    assert body["route"]["toPlaceId"] == "1000774330"     # Library L3


def test_ask_clear_weather_recommends_fastest(client, weather, mazemap_paths,
                                              ilmu_places):
    weather["set"](FORECAST_CLEAR)
    r = client.post("/ask", data={"text": "How to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body["route"]["recommended"] == "fastest"
    assert "Fastest route" in body["reply"]
    assert "covered shortcut" not in body["reply"]   # clear day: no caveat


def test_ask_haze_also_recommends_covered(client, weather, mazemap_paths,
                                          ilmu_places):
    weather["set"](FORECAST_HAZE)
    r = client.post("/ask", data={"text": "Jerebu, how to go Library?"})
    body = r.json()
    assert body["weather"]["forecast"]["condition"] == "haze"
    assert body["route"]["recommended"] == "covered"


def test_ask_audio_question(client, weather, mazemap_paths, ilmu_places,
                            monkeypatch):
    import app.routes.ask as ask_route
    monkeypatch.setattr(ask_route.ilmu_asr, "transcribe",
                        lambda *a, **k: "Hujan, how to go Library tak basah?")
    r = client.post("/ask", files={"audio": ("clip.webm", WAV_BYTES,
                                             "audio/webm")})
    assert r.status_code == 200
    body = r.json()
    assert _get_trace(body, "heard")["input"] == "audio"
    assert body["route"]["recommended"] == "covered"


def test_ask_unknown_place_clarifies(client, weather, mazemap_paths,
                                     ilmu_places):
    r = client.post("/ask", data={"text": "Where is Narnia?"})
    assert r.status_code == 200
    body = r.json()
    assert body["route"] is None
    assert "Which place do you mean?" in body["reply"]
    assert "Library" in body["reply"]
    assert _get_trace(body, "route")["skipped"] == "missing endpoint"


def test_ask_ilmu_failure_returns_prepared_answer(client, weather,
                                                  mazemap_paths, monkeypatch):
    """ILMU chat down -> prepared covered-route answer, fallback: true."""
    import app.routes.ask as ask_route
    def boom(*a, **k):
        raise RuntimeError("ilmu down")
    monkeypatch.setattr(ask_route.ilmu_chat, "chat", boom)
    r = client.post("/ask", data={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body["fallback"] is True
    assert body["route"]["recommended"] == "covered"
    assert body["route"]["toPlaceId"] == "1000774330"
    assert "stay dry" in body["reply"]
    assert _get_trace(body, "fallback")["reason"] == "ilmu-or-weather-unavailable"


def test_ask_weather_failure_returns_prepared_answer(client, mazemap_paths,
                                                     ilmu_places, monkeypatch):
    """MetMalaysia down -> prepared answer too (never a hard 5xx)."""
    import app.routes.ask as ask_route
    def boom():
        raise RuntimeError("weather down")
    monkeypatch.setattr(ask_route.metmalaysia, "weather_now", boom)
    r = client.post("/ask", data={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body["fallback"] is True
    assert body["weather"]["forecast"]["condition"] == "rain"


def test_ask_requires_input(client):
    assert client.post("/ask").status_code == 400
    assert client.post("/ask", data={"text": ""}).status_code == 400
    assert client.post("/ask", data={"text": "x" * 3000}).status_code == 413


def test_ask_rejects_non_audio_upload(client):
    r = client.post("/ask", files={"audio": ("x.txt", b"hi", "text/plain")})
    assert r.status_code == 415


def test_ask_mazemap_failure_returns_prepared_answer(client, weather,
                                                     ilmu_places, monkeypatch):
    """MazeMap down -> prepared answer (no live route, fallback: true)."""
    def boom(*a, **k):
        raise RuntimeError("mazemap down")
    monkeypatch.setattr(route_planner.mazemap, "getPath", boom)
    r = client.post("/ask", data={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body["fallback"] is True
    assert "stay dry" in body["reply"]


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
