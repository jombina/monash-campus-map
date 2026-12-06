"""Tests for POST /timetable (text path, validation, prepared case,
honest failures)."""

import json

from app.services import prepared_match, timetable_reader


def _fake_chat_reply(monkeypatch, items):
    """Stub the chat client to return a JSON array reply."""
    import app.clients.ilmu_chat as ic
    raw = json.dumps(items)
    monkeypatch.setattr(ic, "chat", lambda *a, **k: raw, raising=False)
    monkeypatch.setattr(ic, "chat_vision", lambda *a, **k: raw, raising=False)
    return raw


def _boom(monkeypatch):
    """Stub the chat client to raise (ILMU down)."""
    import app.clients.ilmu_chat as ic

    def boom(*a, **k):
        raise RuntimeError("connection refused")
    monkeypatch.setattr(ic, "chat", boom, raising=False)
    monkeypatch.setattr(ic, "chat_vision", boom, raising=False)


def test_timetable_text(client, fake_key, monkeypatch):
    """Pasted classes read locally by the regex parser — no ILMU call."""
    import app.clients.ilmu_chat as ic
    monkeypatch.setattr(ic, "chat", lambda *a, **k: (_ for _ in ()).throw(
        AssertionError("chat must not run for regex-readable text")),
        raising=False)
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


def test_timetable_ilmu_failure_is_honest(client, fake_key, monkeypatch):
    """ILMU down and the text is not regex-readable -> HTTP 200
    {ok: false, message}, no made-up sample week."""
    _boom(monkeypatch)
    r = client.post("/timetable", data={"text": "my timetable, somewhere"})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is False
    assert body["message"]
    assert "items" not in body and "nextClass" not in body
    failed = next(t for t in body["trace"] if t["step"] == "failed")
    assert failed["reason"] == "ilmu-unavailable"


def test_timetable_text_regex_fallback(client, fake_key, monkeypatch):
    """Regex-readable text is parsed locally even when ILMU chat fails."""
    _boom(monkeypatch)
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
    _boom(monkeypatch)
    r = client.post("/timetable",
                    data={"text": "FIT2004 Lecture 6307 Monday 11:00-13:00"})
    body = r.json()
    assert body.get("ok") is not False
    assert [(i["unitCode"], i["day"]) for i in body["items"]] == [("FIT2004", "Monday")]


def test_timetable_sample_photo_returns_prepared(client, fake_key,
                                                  monkeypatch):
    """The bundled sample timetable screenshot -> prepared answer, no ILMU."""
    import app.clients.ilmu_chat as ic

    def boom(*a, **k):  # pragma: no cover - must never be called
        raise AssertionError("ILMU must not be called for the sample photo")
    monkeypatch.setattr(ic, "chat", boom, raising=False)
    monkeypatch.setattr(ic, "chat_vision", boom, raising=False)
    r = client.post("/timetable",
                    files={"photo": ("timetable.png",
                                     prepared_match.sample_image_bytes(),
                                     "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["source"] == "prepared"
    assert [(i["unitCode"], i["type"], i["day"], i["startTime"], i["roomId"])
            for i in body["items"]] == [
        ("FIT1045", "Lecture", "Monday", "14:00", "6A-1-Auditorium 2"),
        ("FIT1045", "Study slot", "Monday", "16:00", "7-3-Library Learning & Commons"),
        ("FIT1047", "Tutorial", "Tuesday", "08:00", "6A-3-M6307"),
        ("FIT1050", "Applied", "Wednesday", "10:00", "6A-3-6304"),
        ("MAT1830", "Lecture", "Thursday", "13:00", "4-1-4108"),
    ]
    assert body["unresolved"] == [] and body["nextClass"]
    assert body["needsClarification"] is False
    # enrich appends findRoom steps after the prepared marker
    assert any(t.get("source") == "prepared" for t in body["trace"])


def _post_photo(client):
    return client.post("/timetable",
                       files={"photo": ("t.png", b"\x89PNGnot-the-sample", "image/png")})


def test_workshop_and_applied_of_one_unit_both_kept(client, fake_key, monkeypatch):
    """Allocate+ lists FIT1058 Workshop and Applied separately; both stay."""
    _fake_chat_reply(monkeypatch, [
        {"unitCode": "FIT1058", "unitName": "Workshop", "room": "6307", "day": "Mon",
         "startTime": "11:00", "endTime": "13:00", "type": "Workshop"},
        {"unitCode": "FIT1058", "unitName": "Applied", "room": "MA_Audi_2_6117",
         "day": "Wednesday", "startTime": "13:00", "endTime": "15:00", "type": "Applied"},
        {"unitCode": "FIT1047", "unitName": "Applied", "room": "6304", "day": "Thu",
         "startTime": "2pm", "endTime": "4pm", "type": "Applied"},
    ])
    body = _post_photo(client).json()
    assert [(i["unitCode"], i["type"]) for i in body["items"]] == [
        ("FIT1058", "Workshop"), ("FIT1058", "Applied"), ("FIT1047", "Applied")]
    assert body["items"][0]["day"] == "Monday"
    assert body["items"][2]["startTime"] == "14:00"
    assert body["unread"] == []
    assert not body.get("needsClarification")


def test_missing_or_unmatched_room_is_kept_and_flagged(client, fake_key, monkeypatch):
    _fake_chat_reply(monkeypatch, [
        {"unitCode": "FIT1047", "room": "", "day": "Tuesday",
         "startTime": "09:00", "endTime": "11:00", "type": "Applied"},
        {"unitCode": "FIT1047", "room": "Nowhere Hall ZZ", "day": "Friday",
         "startTime": "10:00", "endTime": "12:00", "type": "Workshop"},
    ])
    body = _post_photo(client).json()
    assert len(body["items"]) == 2
    assert all(i["needsPlace"] and not i["resolved"] for i in body["items"])
    assert not body.get("needsClarification")


def test_rows_without_day_or_time_come_back_as_unread(client, fake_key, monkeypatch):
    _fake_chat_reply(monkeypatch, [
        {"unitCode": "FIT1045", "room": "6307", "day": "Monday",
         "startTime": "11:00", "endTime": "13:00", "type": "Lecture"},
        {"unitCode": "FIT1050", "room": "6304", "day": "", "startTime": "",
         "endTime": "", "type": "Tutorial"},
        {"unitCode": "", "room": "", "day": "Thursday", "startTime": "",
         "text": "MAT1830 Applied ?? Thu"},
    ])
    body = _post_photo(client).json()
    assert [i["unitCode"] for i in body["items"]] == ["FIT1045"]
    assert [u["text"] for u in body["unread"]] == ["FIT1050 Tutorial 6304",
                                                   "MAT1830 Applied ?? Thu"]
    assert not body.get("needsClarification")


def test_prompt_asks_for_every_activity():
    assert "List EVERY activity as its own item" in timetable_reader.VISION_PROMPT
