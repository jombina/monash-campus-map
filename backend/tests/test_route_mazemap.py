"""Tests for MazeMap routing: client parsing, planner, /route endpoint.

MazeMap responses are mocked — no network calls in tests.
"""

import json

import pytest
from fastapi.testclient import TestClient

from app.data.loaders import COVERED as COVERED_BRIDGES
from app.main import app
from app.services import route_planner

client = TestClient(app)


def _mazemap_response(indoor=True):
    """Minimal MazeMap routing/path payload with two segments."""
    return {
        "path": {
            "features": [
                {"type": "Feature",
                 "geometry": {"type": "LineString",
                              "coordinates": [[101.60010, 3.06417], [101.60020, 3.06418]]},
                 "properties": {"m": 12.5, "timeEstimateSeconds": 10, "z": 1,
                                "buildingId": 651 if indoor else None}},
                {"type": "Feature",
                 "geometry": {"type": "LineString",
                              "coordinates": [[101.60020, 3.06418], [101.60030, 3.06419]]},
                 "properties": {"m": 20.0, "timeEstimateSeconds": 15, "z": 1,
                                "buildingId": None}},
            ]
        },
        "pathMetrics": {"distanceWalkingMeters": 32.5, "durationWalkingMinutes": 1},
    }


AUD2 = {"placeId": "1000776049", "name": "Auditorium 2",
        "lat": 3.0641718861988694, "lon": 101.59995949206014, "z": "1"}
ROOM6307 = {"placeId": "1000776134", "name": "6307",
            "lat": 3.0638020353837883, "lon": 101.60033192975588, "z": "3"}


@pytest.fixture(autouse=True)
def isolated_route_cache(monkeypatch, tmp_path):
    """plan() caches per (from, to) — give every test a cold, isolated cache."""
    monkeypatch.setattr(route_planner, "CACHE_FILE", tmp_path / "route_cache.json")
    monkeypatch.setattr(route_planner, "_cache", {})
    yield


@pytest.fixture
def mock_mazemap(monkeypatch):
    """Path-shape mock: bridge-door approaches come back indoor, the direct
    AUD2 -> 6307 path crosses open air.

    The direct path has one outdoor segment on floor 3 near the B6A-B7 L3
    bridge endA (3.063922, 101.600302) — within the 15 m covered-proximity
    band — and one far away on floor 1, so covered/open splitting is
    exercised. Call count: fastest (1) + 4 bridges x 2 orders x 2 legs (16) = 17.
    """
    doors = {(d["lat"], d["lon"]) for b in COVERED_BRIDGES
             for d in (b["endA"], b["endB"])}
    calls = []

    def fake_get_path(slat, slon, sz, tlat, tlon, tz):
        calls.append((slat, slon, sz, tlat, tlon, tz))
        if (tlat, tlon) in doors:
            # approach leg to a bridge door: indoor corridor walk
            return [route_planner.mazemap._segment(
                {"geometry": {"type": "LineString",
                              "coordinates": [[slon, slat], [tlon, tlat]]},
                 "properties": {"m": 10.0, "timeEstimateSeconds": 12, "z": int(sz),
                                "buildingId": 4128}})]
        # direct path: outdoor near the bridge, outdoor far away, indoor tail
        return [
            route_planner.mazemap._segment(
                {"geometry": {"type": "LineString",
                              "coordinates": [[101.600302, 3.063930],
                                              [101.600320, 3.063922]]},
                 "properties": {"m": 8.0, "timeEstimateSeconds": 10, "z": 3,
                                "buildingId": None}}),
            route_planner.mazemap._segment(
                {"geometry": {"type": "LineString",
                              "coordinates": [[101.60045, 3.06425],
                                              [101.60050, 3.06430]]},
                 "properties": {"m": 12.0, "timeEstimateSeconds": 15, "z": 1,
                                "buildingId": None}}),
            route_planner.mazemap._segment(
                {"geometry": {"type": "LineString",
                              "coordinates": [[tlon, tlat], [tlon + 0.0001, tlat]]},
                 "properties": {"m": 10.0, "timeEstimateSeconds": 12, "z": int(sz),
                                "buildingId": 4128}}),
        ]

    monkeypatch.setattr(route_planner.mazemap, "getPath", fake_get_path)
    return calls


def test_path_segments_parse_indoor_flag():
    segments = route_planner.mazemap._segment({"geometry": {}, "properties": {}})
    # pure parse-level checks happen via getPath; here check metric defaults
    assert segments["indoor"] is False


def test_plan_returns_fastest_and_covered(mock_mazemap):
    result = route_planner.plan(AUD2, ROOM6307)
    assert result["source"] == "Indoor routes: MazeMap"
    assert result["fastest"]["type"] == "fastest"
    # covered = two MazeMap calls joined through a roofed bridge
    assert result["covered"] is not None
    assert result["covered"]["type"] == "covered"
    assert result["covered"]["via"]["id"] == "bridge-b6a-b7-l3"
    # fastest: 1 call; covered: 4 bridges x 2 directions x 2 legs = 16 calls
    assert len(mock_mazemap) == 17


def test_plan_is_cached_per_from_to_pair(mock_mazemap):
    """Second plan() for the same pair is instant: no new MazeMap calls."""
    first = route_planner.plan(AUD2, ROOM6307)
    assert len(mock_mazemap) == 17
    second = route_planner.plan(AUD2, ROOM6307)
    assert len(mock_mazemap) == 17          # still 17 — served from cache
    assert second == first
    # deep copy: mutating the result must not poison the cache
    second["fastest"]["segments"].clear()
    third = route_planner.plan(AUD2, ROOM6307)
    assert third["fastest"]["segments"] == first["fastest"]["segments"]
    # a different pair misses the cache
    route_planner.plan(ROOM6307, AUD2)
    assert len(mock_mazemap) == 34


def test_plan_cache_persists_to_disk(mock_mazemap, monkeypatch):
    """The memory cache is mirrored to a JSON file a restart can warm up from."""
    route_planner.plan(AUD2, ROOM6307)
    assert route_planner.CACHE_FILE.exists()
    on_disk = json.loads(route_planner.CACHE_FILE.read_text(encoding="utf-8"))
    assert "1000776049|1000776134" in on_disk

    # simulate a restart: memory cache reloaded from the same cache file
    monkeypatch.setattr(route_planner, "_cache", route_planner._load_cache())
    route_planner.plan(AUD2, ROOM6307)
    assert len(mock_mazemap) == 17          # no new network calls


def test_plan_metrics(mock_mazemap):
    result = route_planner.plan(AUD2, ROOM6307)
    f = result["fastest"]
    assert f["totalMetres"] == 30.0
    assert f["minutes"] == 1  # 37s -> rounds to 1
    # outdoor 20 m: 8 m near the bridge = covered, 12 m = open
    assert f["openMetres"] == 12.0
    assert f["coveredMetres"] == 8.0
    assert f["indoorMetres"] == 10.0
    assert f["floors"] == [1, 3]   # outdoor near-bridge seg is on floor 3
    c = result["covered"]
    # best option = B6A-B7 L3: bridge line 22.2 m + 2x 10 m indoor approach;
    # each leg keeps one far outdoor seg (12 m open), the 8 m seg sits within
    # 15 m of the door and counts as covered
    assert c["via"]["id"] == "bridge-b6a-b7-l3"
    assert c["coveredMetres"] == 30.2    # 22.2 m bridge line + 2x 8 m near-door
    assert c["openMetres"] == 12.0
    assert c["indoorMetres"] == 20.0     # 2x 10 m indoor approach legs


def test_plan_no_covered_when_fully_sheltered(monkeypatch):
    """openMetres == 0 -> covered is None (no detour offered)."""
    def fake_get_path(slat, slon, sz, tlat, tlon, tz):
        return [route_planner.mazemap._segment(
            {"geometry": {"type": "LineString",
                          "coordinates": [[slon, slat], [tlon, tlat]]},
             "properties": {"m": 10.0, "timeEstimateSeconds": 12, "z": 1,
                            "buildingId": 4128}})]
    monkeypatch.setattr(route_planner.mazemap, "getPath", fake_get_path)
    result = route_planner.plan(AUD2, ROOM6307)
    assert result["fastest"]["openMetres"] == 0
    assert result["covered"] is None


def test_route_endpoint_place_ids(mock_mazemap):
    resp = client.get("/route", params={"from": "1000776049", "to": "1000776134"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["source"] == "Indoor routes: MazeMap"
    assert body["from"]["placeId"] == "1000776049"
    assert body["to"]["placeId"] == "1000776134"
    assert set(body["fastest"]) >= {"totalMetres", "minutes", "openMetres",
                                    "indoorMetres", "floors", "segments"}


def test_route_endpoint_unknown_place():
    resp = client.get("/route", params={"from": "999999999", "to": "1000776134"})
    assert resp.status_code == 404


def test_route_fallback_on_mazemap_failure(monkeypatch):
    """MazeMap down -> 200 with the prepared live-route fallback file."""
    def boom(*a, **k):
        raise RuntimeError("mazemap down")
    monkeypatch.setattr(route_planner.mazemap, "getPath", boom)
    resp = client.get("/route", params={"from": "1000776049", "to": "1000776134"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["fallback"] is True
    assert body["fastest"]["segments"], "prepared file keeps real segments"
    assert body["fastest"]["openMetres"] == 0          # fully indoor live route
    assert body["fastest"]["floors"] == [1, 2, 3]


def test_route_fallback_502_when_no_prepared_route(monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("mazemap down")
    monkeypatch.setattr(route_planner.mazemap, "getPath", boom)
    resp = client.get("/route", params={"from": "1000776134", "to": "1000776049"})
    assert resp.status_code == 502


def test_route_fallback_library_level_3(monkeypatch):
    """MazeMap down -> prepared Aud2 -> Library (Level 3, POI 1000774330) route."""
    def boom(*a, **k):
        raise RuntimeError("mazemap down")
    monkeypatch.setattr(route_planner.mazemap, "getPath", boom)
    resp = client.get("/route", params={"from": "1000776049", "to": "1000774330"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["fallback"] is True
    assert body["to"]["placeId"] == "1000774330"
    assert int(body["to"]["z"]) == 3
    assert body["covered"]["via"]["id"] == "bridge-b6a-b7-l3"
    # the covered option crosses on Level 3 and reaches the Library dry
    assert 3 in body["covered"]["floors"]
    assert body["covered"]["openMetres"] == 0.0


def test_route_cached_beats_mazemap_failure(mock_mazemap, monkeypatch):
    """A pair routed once while MazeMap is up serves from cache when it's down."""
    route_planner.plan(AUD2, ROOM6307)
    def boom(*a, **k):
        raise RuntimeError("mazemap down")
    monkeypatch.setattr(route_planner.mazemap, "getPath", boom)
    resp = client.get("/route", params={"from": "1000776049", "to": "1000776134"})
    assert resp.status_code == 200
    assert resp.json()["source"] == "Indoor routes: MazeMap"


def test_route_graph_mode_still_works():
    """Non-numeric place ids keep using the waypoint graph / straight-line logic."""
    resp = client.get("/route", params={"from": "3.0652,101.6071", "to": "6-3-04"})
    assert resp.status_code == 200
