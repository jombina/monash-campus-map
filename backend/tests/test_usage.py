"""Tests for POST /usage and GET /usage/summary (Supabase mocked, no network)."""

import json

import pytest

from app.clients import supabase

TS = 1_796_000_000_000


def _event(**over):
    body = {"sessionId": "0b6c2f1e-1234-4abc-9def-001122334455", "event": "route_viewed",
            "props": {"fastestOpenM": 46, "coveredOpenM": 0}, "ts": TS}
    body.update(over)
    return body


@pytest.fixture
def no_supabase(monkeypatch, tmp_path):
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_KEY", raising=False)
    f = tmp_path / "usage.jsonl"
    monkeypatch.setenv("USAGE_LOG_PATH", str(f))
    return f


@pytest.fixture
def with_supabase(monkeypatch, tmp_path):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co/")
    monkeypatch.setenv("SUPABASE_SERVICE_KEY", "service-key")
    f = tmp_path / "usage.jsonl"
    monkeypatch.setenv("USAGE_LOG_PATH", str(f))
    inserted, selected = [], []

    def fake_insert(url, key, table, row):
        inserted.append((url, key, table, row))

    def fake_select(url, key, table):
        selected.append(table)
        return [{"key": "session_start", "n": 3}, {"key": "route_viewed", "n": 5},
                {"key": "helped", "n": 2}, {"key": "helped:yes", "n": 2}, {"key": "_sessions", "n": 3}]

    monkeypatch.setattr(supabase, "insert_row", fake_insert)
    monkeypatch.setattr(supabase, "select_all", fake_select)
    return {"inserted": inserted, "selected": selected, "file": f}


def test_post_writes_jsonl_without_supabase(client, no_supabase):
    r = client.post("/usage", json=_event())
    assert r.status_code == 204
    row = json.loads(no_supabase.read_text(encoding="utf-8").strip())
    assert row["session_id"].startswith("0b6c2f1e")
    assert row["event"] == "route_viewed"
    assert row["props"] == {"fastestOpenM": 46, "coveredOpenM": 0}
    assert row["ts"].startswith("2026-")


def test_post_goes_to_supabase_when_configured(client, with_supabase):
    r = client.post("/usage", json=_event(event="helped", props={"answer": "yes"}))
    assert r.status_code == 204
    (url, key, table, row), = with_supabase["inserted"]
    assert url == "https://example.supabase.co"
    assert key == "service-key"
    assert table == "usage_events"
    assert row["event"] == "helped" and row["props"] == {"answer": "yes"}
    assert not with_supabase["file"].exists()


def test_supabase_failure_falls_back_to_file(client, with_supabase, monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("down")
    monkeypatch.setattr(supabase, "insert_row", boom)
    r = client.post("/usage", json=_event(event="arrived", props={}))
    assert r.status_code == 204
    assert json.loads(with_supabase["file"].read_text(encoding="utf-8"))["event"] == "arrived"


@pytest.mark.parametrize("body", [
    _event(event="hack"),
    _event(sessionId="short"),
    _event(sessionId="bad id with spaces!"),
    _event(ts=5),
    _event(props={"nested": {"a": 1}}),
    _event(props={"big": "x" * 2000}),
    _event(props={f"k{i}": i for i in range(20)}),
])
def test_invalid_payload_still_204_and_not_stored(client, no_supabase, body):
    r = client.post("/usage", json=body)
    assert r.status_code == 204
    assert not no_supabase.exists()


def test_garbage_and_oversized_body_still_204(client, no_supabase):
    assert client.post("/usage", content=b"not json").status_code == 204
    assert client.post("/usage", content=b"{" + b"a" * 5000).status_code == 204
    assert client.post("/usage").status_code == 204
    assert not no_supabase.exists()


def test_tour_events_are_accepted(client, no_supabase):
    r = client.post("/usage", json=_event(event="tour_step", props={"step": 2}))
    assert r.status_code == 204
    row = json.loads(no_supabase.read_text(encoding="utf-8").strip())
    assert row["event"] == "tour_step"
    assert row["props"] == {"step": 2}


def test_tour_skipped_event_is_accepted(client, no_supabase):
    r = client.post("/usage", json=_event(event="tour_skipped", props={"step": 0}))
    assert r.status_code == 204
    row = json.loads(no_supabase.read_text(encoding="utf-8").strip())
    assert row["event"] == "tour_skipped"
    assert row["props"] == {"step": 0}


def test_tour_step_with_bad_props_rejected(client, no_supabase):
    r = client.post("/usage", json=_event(event="tour_step", props={"step": {"n": 1}}))
    assert r.status_code == 204
    assert not no_supabase.exists()


def test_summary_from_file(client, no_supabase):
    for ev, props, sid in [("session_start", {}, "aaaaaaaa-1"), ("route_viewed", {"fastestOpenM": 46}, "aaaaaaaa-1"),
                           ("session_start", {}, "bbbbbbbb-2"), ("helped", {"answer": "yes"}, "bbbbbbbb-2"),
                           ("helped", {"answer": "no"}, "aaaaaaaa-1")]:
        client.post("/usage", json=_event(event=ev, props=props, sessionId=sid))
    body = client.get("/usage/summary").json()
    assert body["sessions"] == 2
    assert body["events"] == 5
    assert body["byEvent"]["session_start"] == 2
    assert body["helped"] == {"yes": 1, "no": 1}
    assert body["source"] == "file"


def test_summary_empty_file(client, no_supabase):
    body = client.get("/usage/summary").json()
    assert body["sessions"] == 0 and body["events"] == 0


def test_summary_from_supabase_view(client, with_supabase):
    body = client.get("/usage/summary").json()
    assert with_supabase["selected"] == ["usage_summary"]
    assert body["sessions"] == 3
    assert body["byEvent"] == {"session_start": 3, "route_viewed": 5, "helped": 2}
    assert body["events"] == 10
    assert body["helped"] == {"yes": 2, "no": 0}
    assert body["source"] == "supabase"


def test_supabase_client_sends_service_headers(monkeypatch):
    calls = {}

    class Resp:
        def raise_for_status(self):
            pass

    def fake_post(url, json=None, headers=None, timeout=None):
        calls.update(url=url, json=json, headers=headers, timeout=timeout)
        return Resp()

    monkeypatch.setattr(supabase.httpx, "post", fake_post)
    supabase.insert_row("https://x.supabase.co", "k", "usage_events", {"event": "arrived"})
    assert calls["url"] == "https://x.supabase.co/rest/v1/usage_events"
    assert calls["headers"]["apikey"] == "k"
    assert calls["headers"]["Authorization"] == "Bearer k"
    assert calls["headers"]["Prefer"] == "return=minimal"
