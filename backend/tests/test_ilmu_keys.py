"""Second ILMU key takes over only when the first is spent."""

import httpx
import openai
import pytest

from app import config
import app.clients.ilmu_keys as ik


class Resp:
    def __init__(self, status):
        self.status_code = status


@pytest.fixture
def two_keys(fake_key, monkeypatch):
    monkeypatch.setattr(config, "API_KEY_2", "key-two")


def _fake_post(statuses, seen):
    def fake(url, headers=None, **kw):
        key = headers["Authorization"].split()[1]
        seen.append(key)
        return Resp(statuses[key])
    return fake


def test_post_402_uses_second_key(two_keys, monkeypatch):
    seen = []
    monkeypatch.setattr(ik.requests, "post",
                        _fake_post({"test-key": 402, "key-two": 200}, seen))
    assert ik.post("u", headers={"X": "1"}).status_code == 200
    assert seen == ["test-key", "key-two"]


def test_post_500_does_not_switch(two_keys, monkeypatch):
    seen = []
    monkeypatch.setattr(ik.requests, "post",
                        _fake_post({"test-key": 500, "key-two": 200}, seen))
    assert ik.post("u").status_code == 500
    assert seen == ["test-key"]


def test_post_one_key_as_before(fake_key, monkeypatch):
    seen = []
    monkeypatch.setattr(ik.requests, "post",
                        _fake_post({"test-key": 402}, seen))
    assert ik.post("u").status_code == 402
    assert seen == ["test-key"]


def _status_error(status):
    req = httpx.Request("POST", "http://x")
    return openai.APIStatusError("err", response=httpx.Response(status, request=req),
                                 body=None)


class FakeClient:
    def __init__(self, key, statuses, seen):
        def create(**kw):
            seen.append(key)
            if statuses[key] != 200:
                raise _status_error(statuses[key])
            return "ok"
        self.chat = type("C", (), {"completions": type("P", (), {"create": staticmethod(create)})})


def _patch_clients(monkeypatch, statuses, seen):
    monkeypatch.setattr(ik, "_client", lambda key: FakeClient(key, statuses, seen))


def test_chat_402_uses_second_key(two_keys, monkeypatch):
    seen = []
    _patch_clients(monkeypatch, {"test-key": 402, "key-two": 200}, seen)
    assert ik.chat_create(model="m") == "ok"
    assert seen == ["test-key", "key-two"]


def test_chat_500_does_not_switch(two_keys, monkeypatch):
    seen = []
    _patch_clients(monkeypatch, {"test-key": 500, "key-two": 200}, seen)
    with pytest.raises(openai.APIStatusError):
        ik.chat_create(model="m")
    assert seen == ["test-key"]


def test_chat_one_key_as_before(fake_key, monkeypatch):
    seen = []
    _patch_clients(monkeypatch, {"test-key": 200}, seen)
    assert ik.chat_create(model="m") == "ok"
    assert seen == ["test-key"]


def test_no_key_still_not_configured(monkeypatch):
    monkeypatch.setattr(config, "API_KEY", "")
    monkeypatch.setattr(config, "API_KEY_2", "")
    import app.clients.ilmu_chat as ic
    with pytest.raises(RuntimeError, match="not configured"):
        ic.chat("hi")
