"""Tests for /api/asr, /api/tts, /api/embeddings, /api/rerank, /api/audio."""

import base64

import pytest


@pytest.fixture
def with_key(fake_key):
    yield


WAV_BYTES = b"RIFF0000WAVEfmt "  # tiny non-valid header; client is stubbed


def test_asr_success(client, with_key, monkeypatch):
    import app.clients.ilmu_asr as ia
    monkeypatch.setattr(ia, "transcribe", lambda *a, **k: "where is the library")
    r = client.post("/api/asr", files={"audio": ("clip.webm", WAV_BYTES, "audio/webm")})
    assert r.status_code == 200
    assert r.json()["text"] == "where is the library"


def test_asr_rejects_non_audio(client, with_key):
    r = client.post("/api/asr", files={"audio": ("x.txt", b"hi", "text/plain")})
    assert r.status_code == 415


def test_asr_empty_file(client, with_key):
    r = client.post("/api/asr", files={"audio": ("x.webm", b"", "audio/webm")})
    assert r.status_code == 400


def test_asr_failure_returns_fallback(client, with_key, monkeypatch):
    import app.clients.ilmu_asr as ia
    def boom(*a, **k):
        raise RuntimeError("asr down")
    monkeypatch.setattr(ia, "transcribe", boom)
    r = client.post("/api/asr", files={"audio": ("clip.webm", WAV_BYTES, "audio/webm")})
    assert r.status_code == 200
    body = r.json()
    assert body["fallback"] is True
    assert body["text"] == "Hujan, how to go Library tak basah?"


def test_tts_success(client, with_key, monkeypatch):
    import app.clients.ilmu_tts as it
    monkeypatch.setattr(it, "synthesize", lambda *a, **k: b"MP3DATA")
    r = client.post("/api/tts", json={"text": "Walk to the library"})
    assert r.status_code == 200
    assert r.content == b"MP3DATA"
    assert r.headers["content-type"] == "audio/mpeg"


def test_tts_failure_returns_reply_text(client, monkeypatch):
    import app.clients.ilmu_tts as it
    def boom(*a, **k):
        raise RuntimeError("tts down")
    monkeypatch.setattr(it, "synthesize", boom)
    r = client.post("/api/tts", json={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body["fallback"] is True
    assert body["text"] == ("Take the covered bridge on Level 3 to the Library, "
                            "2 min longer, you'll stay dry. Jom!")


def test_tts_validation(client, with_key):
    assert client.post("/api/tts", json={"text": ""}).status_code == 422
    assert client.post("/api/tts", json={}).status_code == 422
    assert client.post("/api/tts", json={"text": "hi", "speed": 9}).status_code == 422


def test_embeddings_success(client, with_key, monkeypatch):
    import app.clients.ilmu_embed as ie
    monkeypatch.setattr(ie, "embed", lambda texts: [[0.1, 0.2]] * len(texts))
    r = client.post("/api/embeddings", json={"input": ["hello", "world"]})
    assert r.status_code == 200
    body = r.json()
    assert body["dimensions"] == 2
    assert len(body["embeddings"]) == 2


def test_embeddings_failure(client, with_key, monkeypatch):
    import app.clients.ilmu_embed as ie
    def boom(*a, **k):
        raise RuntimeError("embed down")
    monkeypatch.setattr(ie, "embed", boom)
    r = client.post("/api/embeddings", json={"input": "hello"})
    assert r.status_code == 502


def test_rerank_success(client, with_key, monkeypatch):
    import app.clients.ilmu_embed as ie
    monkeypatch.setattr(ie, "rerank", lambda q, d, **k:
                        [{"index": 1, "relevance_score": 0.9},
                         {"index": 0, "relevance_score": 0.1}])
    r = client.post("/api/rerank", json={"query": "library", "documents": ["a", "b"]})
    assert r.status_code == 200
    assert r.json()["results"][0]["index"] == 1


def test_rerank_validation(client, with_key):
    assert client.post("/api/rerank", json={"query": "q", "documents": []}).status_code == 422


def test_audio_requires_text(client, with_key):
    assert client.get("/api/audio").status_code == 400


def test_audio_success(client, with_key, monkeypatch, tmp_path):
    import app.data.loaders as loaders
    import app.routes.voice as vr
    monkeypatch.setattr(vr.loaders, "AUDIO_CACHE_DIR", tmp_path)
    import app.clients.ilmu_tts as it
    monkeypatch.setattr(it, "synthesize", lambda text, **k: b"AUDIO" + text.encode())
    r = client.get("/api/audio", params={"text": "Turn left"})
    assert r.status_code == 200
    assert r.headers["content-type"] == "audio/mpeg"
    # second call served from disk cache (synthesize stub removed to prove it)
    monkeypatch.setattr(it, "synthesize", lambda text, **k: (_ for _ in ()).throw(AssertionError("should be cached")))
    r2 = client.get("/api/audio", params={"text": "Turn left"})
    assert r2.status_code == 200
    assert r2.content == r.content
