"""Tests for POST /timetable (text path, validation, fallback)."""

import json

from app.services import timetable_reader


def _fake_chat_reply(monkeypatch, items):
    """Stub the chat client to return a JSON array reply."""
    import app.clients.ilmu_chat as ic
    raw = json.dumps(items)
    monkeypatch.setattr(ic, "chat", lambda *a, **k: raw, raising=False)
    monkeypatch.setattr(ic, "chat_vision", lambda *a, **k: raw, raising=False)
    return raw


def test_timetable_text(client, fake_key, monkeypatch):
    _fake_chat_reply(monkeypatch, [{
        "unitCode": "FIT1045", "room": "6-3-04", "day": "Thursday",
        "startTime": "14:00", "endTime": "16:00", "type": "Tutorial",
    }])
    r = client.post("/timetable", data={"text": "FIT1045 Tutorial 6-3-04 Thu 14:00-16:00"})
    assert r.status_code == 200
    body = r.json()
    assert body["items"][0]["unitCode"] == "FIT1045"
    assert body["items"][0]["roomId"]
    assert body["source"] == "text"


def test_timetable_requires_input(client, fake_key):
    r = client.post("/timetable", data={})
    assert r.status_code == 400


def test_timetable_followup_requires_draft(client, fake_key):
    r = client.post("/timetable", data={"followUp": "Thursday"})
    assert r.status_code == 400


def test_timetable_bad_draft_json(client, fake_key):
    r = client.post("/timetable", data={"draft": "{not json", "followUp": "Thursday"})
    assert r.status_code == 400


def test_timetable_ilmu_failure_returns_fallback(client, fake_key, monkeypatch):
    import app.clients.ilmu_chat as ic
    def boom(*a, **k):
        raise RuntimeError("connection refused")
    monkeypatch.setattr(ic, "chat", boom, raising=False)
    monkeypatch.setattr(ic, "chat_vision", boom, raising=False)
    r = client.post("/timetable", data={"text": "my timetable, somewhere"})
    assert r.status_code == 200
    body = r.json()
    assert body["fallback"] is True
    assert body["items"], "sample week must be non-empty"
    assert any(it["room"] == "6307" for it in body["items"])
    assert body["needsClarification"] is False


def test_timetable_regex_fallback(client, fake_key, monkeypatch):
    import app.clients.ilmu_chat as ic
    monkeypatch.setattr(ic, "chat", lambda *a, **k: "no json here",
                        raising=False)
    r = client.post("/timetable",
                    data={"text": "FIT1045 Tutorial 6-3-04 Thu 14:00-16:00\n"
                                  "MTH2010 Lecture 2308 Fri 09:00-11:00"})
    assert r.status_code == 200
    items = r.json()["items"]
    assert [i["unitCode"] for i in items] == ["FIT1045", "MTH2010"]


def test_enrich_resolves_room():
    items = [{"unitCode": "FIT1045", "unitName": "", "room": "6-3-04",
              "day": "Thursday", "startTime": "14:00", "endTime": "16:00",
              "type": "Tutorial"}]
    items, next_class, unresolved = timetable_reader.enrich(items, [])
    assert items[0]["resolved"] is True
    assert unresolved == []


def test_timetable_failure_reads_own_pasted_text(client, fake_key, monkeypatch):
    import app.clients.ilmu_chat as ic
    def boom(*a, **k):
        raise RuntimeError("connection refused")
    monkeypatch.setattr(ic, "chat", boom, raising=False)
    r = client.post("/timetable",
                    data={"text": "FIT2004 Lecture 6307 Monday 11:00-13:00"})
    body = r.json()
    assert not body.get("fallback")
    assert [(i["unitCode"], i["day"]) for i in body["items"]] == [("FIT2004", "Monday")]
