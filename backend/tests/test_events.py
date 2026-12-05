"""Tests for POST /event, GET /events, DELETE /events."""

import json

import pytest

from app.data import loaders


@pytest.fixture
def tmp_events(monkeypatch, tmp_path):
    """Redirect the event store to a temp file."""
    f = tmp_path / "events.json"
    monkeypatch.setattr(loaders, "EVENTS_FILE", f)
    import app.services.event_reader as er
    monkeypatch.setattr(er.loaders, "EVENTS_FILE", f)
    yield f


def _fake_chat_reply(monkeypatch, items):
    import app.clients.ilmu_chat as ic
    raw = json.dumps(items)
    monkeypatch.setattr(ic, "chat", lambda *a, **k: raw, raising=False)
    monkeypatch.setattr(ic, "chat_vision", lambda *a, **k: raw, raising=False)


def test_event_text_saved(client, fake_key, monkeypatch, tmp_events):
    _fake_chat_reply(monkeypatch, [{
        "eventName": "Gaming Night", "venue": "6-3-04", "date": "2099-12-10",
        "time": "19:00", "organizer": "MUSA Club",
    }])
    r = client.post("/event", data={"text": "Gaming Night at 6-3-04"})
    assert r.status_code == 200
    body = r.json()
    assert body["saved"] == 1
    assert body["items"][0]["resolved"] is True

    r = client.get("/events")
    assert r.status_code == 200
    assert r.json()["events"][0]["eventName"] == "Gaming Night"


def test_event_no_dup(client, fake_key, monkeypatch, tmp_events):
    _fake_chat_reply(monkeypatch, [{
        "eventName": "Gaming Night", "venue": "6-3-04", "date": "2099-12-10",
        "time": "19:00", "organizer": "MUSA Club",
    }])
    client.post("/event", data={"text": "Gaming Night"})
    r = client.post("/event", data={"text": "Gaming Night"})
    assert r.json()["saved"] == 1


def test_events_period_validation(client):
    assert client.get("/events", params={"period": "bogus"}).status_code == 422
    assert client.get("/events", params={"period": "7d"}).status_code == 200


def test_delete_events(client, fake_key, monkeypatch, tmp_events):
    _fake_chat_reply(monkeypatch, [{
        "eventName": "Gaming Night", "venue": "6-3-04", "date": "2099-12-10",
        "time": "19:00", "organizer": "MUSA Club",
    }])
    client.post("/event", data={"text": "Gaming Night"})
    r = client.delete("/events", params={"eventName": "Gaming Night"})
    assert r.status_code == 200
    assert r.json()["deleted"] == 1
    assert client.get("/events").json()["events"] == []


def test_event_requires_input(client, fake_key):
    assert client.post("/event", data={}).status_code == 400


def test_event_ilmu_failure_returns_fallback(client, fake_key, monkeypatch, tmp_events):
    import app.clients.ilmu_chat as ic
    def boom(*a, **k):
        raise RuntimeError("timeout")
    monkeypatch.setattr(ic, "chat", boom, raising=False)
    monkeypatch.setattr(ic, "chat_vision", boom, raising=False)
    r = client.post("/event", data={"text": "some poster text"})
    assert r.status_code == 200
    body = r.json()
    assert body["fallback"] is True
    assert len(body["items"]) == 1
    assert body["items"][0]["venue"] == "6307"
    assert body["items"][0]["date"]
    assert client.get("/events").json()["events"] == []
