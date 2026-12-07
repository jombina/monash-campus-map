"""Tests for /find-room, /route, /api/buildings."""

from app.data import loaders


def test_find_room_exact(client):
    some = loaders.ROOMS[0]
    r = client.get("/find-room", params={"code": some["roomId"]})
    assert r.status_code == 200
    body = r.json()
    assert body["roomId"] == some["roomId"]
    assert body["matchQuality"] == "exact"


def test_find_room_m_code_only_room(client):
    body = client.get("/find-room", params={"code": "6307"}).json()
    assert body["roomId"] == "6A-3-M6307"
    assert body["matchQuality"] == "mcode"


def test_find_room_plain_code_beats_m_code(client):
    body = client.get("/find-room", params={"code": "6117"}).json()
    assert body["roomId"] == "6A-1-6117A"


def test_find_room_not_found(client):
    r = client.get("/find-room", params={"code": "zzz-no-such-room-9999"})
    assert r.status_code == 404
    assert r.json()["detail"]["error"] == "room not found"


def test_find_room_requires_code(client):
    assert client.get("/find-room").status_code == 422


def test_route_straight_line(client):
    r = client.get("/route", params={"from": "3.0652,101.6071", "to": "6-3-04"})
    assert r.status_code == 200
    body = r.json()
    assert body["totalMinutes"] >= 1
    assert body["segments"]


def test_route_bad_from(client):
    r = client.get("/route", params={"from": "not-a-coord", "to": "6-3-04"})
    assert r.status_code == 400


def test_route_unknown_destination(client):
    r = client.get("/route", params={"to": "zzz-no-such-room-9999"})
    assert r.status_code == 404


def test_api_buildings(client):
    r = client.get("/api/buildings")
    assert r.status_code == 200
    buildings = r.json()
    assert len(buildings) == len(loaders.CAMPUS["buildings"])
    for b in buildings:
        assert {"id", "name", "entrance"} <= set(b)
