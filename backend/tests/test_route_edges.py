"""Route edge cases: real floor levels, unroutable bridge legs, unroutable pairs."""

import pytest

from app.clients import mazemap
from app.data import loaders
from app.routes import rooms
from app.services import route_planner

AUD2, ROOM6307 = "1000776049", "1000776134"


@pytest.fixture(autouse=True)
def isolated_route_cache(monkeypatch, tmp_path):
    monkeypatch.setattr(route_planner, "CACHE_FILE", tmp_path / "route_cache.json")
    monkeypatch.setattr(route_planner, "_cache", {})


def _leg(slat, slon, sz, tlat, tlon, tz):
    return [{"coords": [[slon, slat], [tlon, tlat]], "metres": 10.0,
             "seconds": 8.0, "floor": float(sz), "indoor": False}]


def test_place_uses_mazemap_z_not_floor_name():
    poi = next(p for p in loaders.POIS_BY_ID.values()
               if p.get("point") and p.get("floorName") == "0" and p.get("z") == -1)
    assert rooms._place(str(poi["poiId"]))["z"] == -1


def test_unroutable_bridge_leg_is_skipped(client, monkeypatch):
    def fake(slat, slon, sz, tlat, tlon, tz):
        if int(float(sz)) != 1 or int(float(tz)) != 3:
            raise mazemap.NoPath("404")
        return _leg(slat, slon, sz, tlat, tlon, tz)
    monkeypatch.setattr(mazemap, "getPath", fake)
    r = client.get("/route", params={"from": AUD2, "to": ROOM6307})
    assert r.status_code == 200
    assert r.json()["fastest"]["segments"]
    assert route_planner._cache  # a permanent gap is safe to cache


def test_transient_bridge_failure_is_not_cached(client, monkeypatch):
    def fake(slat, slon, sz, tlat, tlon, tz):
        if int(float(sz)) != 1 or int(float(tz)) != 3:
            raise RuntimeError("timeout")
        return _leg(slat, slon, sz, tlat, tlon, tz)
    monkeypatch.setattr(mazemap, "getPath", fake)
    assert client.get("/route", params={"from": AUD2, "to": ROOM6307}).status_code == 200
    assert not route_planner._cache


def test_unroutable_pair_returns_estimate(client, monkeypatch):
    def fake(*a):
        raise mazemap.NoPath("404")
    monkeypatch.setattr(mazemap, "getPath", fake)
    r = client.get("/route", params={"from": ROOM6307, "to": AUD2})
    assert r.status_code == 200
    body = r.json()
    assert body["estimated"] is True
    assert body["covered"] is None
    assert body["fastest"]["totalMetres"] > 0
    assert body["fastest"]["openMetres"] == body["fastest"]["totalMetres"]
    assert len(body["fastest"]["segments"][0]["coords"]) == 2
    assert not route_planner._cache


@pytest.mark.parametrize("status,error", [(404, mazemap.NoPath), (503, Exception)])
def test_client_marks_only_4xx_as_no_path(monkeypatch, status, error):
    import requests

    resp = requests.Response()
    resp.status_code = status
    monkeypatch.setattr(mazemap.requests, "get", lambda *a, **k: resp)
    with pytest.raises(error) as caught:
        mazemap.getPath(1, 2, 0, 3, 4, 0)
    assert isinstance(caught.value, mazemap.NoPath) is (status == 404)
