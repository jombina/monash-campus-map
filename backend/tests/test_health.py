"""Tests for /health and /ping."""

from app.data import loaders


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["rooms"] == len(loaders.ROOMS)
    assert isinstance(body["ilmu"], bool)


def test_ping(client):
    r = client.get("/ping")
    assert r.status_code == 200
    assert r.json()["ok"] is True
