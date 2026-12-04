"""Tests for POST /snap with a stubbed vision client."""

import base64
import json


PNG_1PX = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")


def test_snap_success(client, fake_key, monkeypatch):
    import app.clients.ilmu_vision as iv
    monkeypatch.setattr(iv, "identify_location", lambda *a, **k: {
        "roomId": "6-3-04", "landmark": "", "level": None, "clues": "door sign"})
    r = client.post("/snap", files={"photo": ("door.png", PNG_1PX, "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["position"]["source"] == "room-sign"
    assert body["position"]["roomId"]


def test_snap_no_candidates(client, fake_key, monkeypatch):
    import app.clients.ilmu_vision as iv
    monkeypatch.setattr(iv, "identify_location", lambda *a, **k: {
        "roomId": "", "landmark": "", "level": None, "clues": "blank wall"})
    r = client.post("/snap", files={"photo": ("wall.png", PNG_1PX, "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["position"] is None
    assert "message" in body


def test_snap_rejects_non_image(client, fake_key):
    r = client.post("/snap", files={"photo": ("note.txt", b"hello", "text/plain")})
    assert r.status_code == 415


def test_snap_ilmu_failure_returns_fallback(client, fake_key, monkeypatch):
    import app.clients.ilmu_vision as iv
    def boom(*a, **k):
        raise RuntimeError("vision timeout")
    monkeypatch.setattr(iv, "identify_location", boom)
    r = client.post("/snap", files={"photo": ("door.png", PNG_1PX, "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["fallback"] is True
    assert body["position"]["building"] == "Building 6A"
    assert body["position"]["level"] == 1
    assert "canteen" in body["position"]["description"].lower()
