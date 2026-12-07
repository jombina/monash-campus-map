"""Tests for /api/asr, /api/tts, /api/embeddings, /api/rerank, /api/audio."""

import base64

import pytest


@pytest.fixture
def with_key(fake_key):
    yield


WAV_BYTES = b"RIFF0000WAVEfmt " + b"\x00" * 2048  # >1 KB; client is stubbed


def test_asr_success(client, with_key, monkeypatch):
    import app.clients.ilmu_asr as ia
    monkeypatch.setattr(ia, "transcribe", lambda *a, **k: "where is the library")
    r = client.post("/api/asr", files={"audio": ("clip.webm", WAV_BYTES, "audio/webm")})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["text"] == "where is the library"
    assert body["source"] == "ilmu"


def test_asr_chrome_webm_passes_metadata(client, with_key, monkeypatch):
    """Chrome recording: filename + content type forwarded to ILMU, no language."""
    import app.clients.ilmu_asr as ia
    calls = {}

    def fake_transcribe(data, filename="audio.webm", content_type="audio/webm"):
        calls.update(filename=filename, content_type=content_type)
        return "how do I get to the library lah"

    monkeypatch.setattr(ia, "transcribe", fake_transcribe)
    r = client.post("/api/asr", files={"audio": ("clip.webm", WAV_BYTES, "audio/webm")})
    assert r.status_code == 200
    assert calls == {"filename": "clip.webm", "content_type": "audio/webm"}
    assert r.json()["text"] == "how do I get to the library lah"


def test_asr_iphone_m4a_passes_metadata(client, with_key, monkeypatch):
    """iPhone Safari recording (audio/mp4 .m4a): accepted, metadata forwarded."""
    import app.clients.ilmu_asr as ia
    calls = {}

    def fake_transcribe(data, filename="audio.webm", content_type="audio/webm"):
        calls.update(filename=filename, content_type=content_type)
        return "图书馆在哪里"

    monkeypatch.setattr(ia, "transcribe", fake_transcribe)
    r = client.post("/api/asr", files={"audio": ("recording.m4a", WAV_BYTES, "audio/mp4")})
    assert r.status_code == 200
    assert calls == {"filename": "recording.m4a", "content_type": "audio/mp4"}
    assert r.json()["text"] == "图书馆在哪里"


def test_asr_no_language_param_sent(client, with_key, monkeypatch):
    """English/Malay/Mandarin mixing: ILMU gets only the file, no language field."""
    import app.clients.ilmu_asr as ia
    import app.clients.ilmu_keys as ik
    calls = {}

    class Resp:
        status_code = 200

        def raise_for_status(self):
            pass

        def json(self):
            return {"text": "mixed langs ok"}

    def fake_post(url, headers=None, files=None, data=None, timeout=None):
        calls.update(url=url, files=files, data=data)
        return Resp()

    monkeypatch.setattr(ik.requests, "post", fake_post)
    ia.transcribe(WAV_BYTES, filename="clip.webm", content_type="audio/webm")
    assert calls["files"]["file"][0] == "clip.webm"
    assert "language" not in (calls["data"] or {})


def test_asr_rejects_file_over_5mb(client, with_key):
    big = b"\x00" * (5 * 1024 * 1024 + 1)
    r = client.post("/api/asr", files={"audio": ("big.webm", big, "audio/webm")})
    assert r.status_code == 413
    body = r.json()
    assert body["ok"] is False
    assert body["message"]


def test_asr_rejects_file_under_1kb(client, with_key):
    r = client.post("/api/asr", files={"audio": ("tiny.webm", b"\x00" * 999, "audio/webm")})
    assert r.status_code == 400
    body = r.json()
    assert body["ok"] is False
    assert body["message"]


def test_asr_accepts_1kb_boundary(client, with_key, monkeypatch):
    import app.clients.ilmu_asr as ia
    monkeypatch.setattr(ia, "transcribe", lambda *a, **k: "exactly one kb")
    r = client.post("/api/asr", files={"audio": ("clip.webm", b"\x00" * 1024, "audio/webm")})
    assert r.status_code == 200
    assert r.json()["text"] == "exactly one kb"


def test_asr_rejects_non_audio(client, with_key):
    r = client.post("/api/asr", files={"audio": ("x.txt", b"hi", "text/plain")})
    assert r.status_code == 415


def test_asr_empty_file(client, with_key):
    r = client.post("/api/asr", files={"audio": ("x.webm", b"", "audio/webm")})
    assert r.status_code == 400


def test_asr_failure_is_honest(client, with_key, monkeypatch):
    """ILMU ASR down -> HTTP 200 {ok: false, message}, no made-up text."""
    import app.clients.ilmu_asr as ia
    def boom(*a, **k):
        raise RuntimeError("asr down")
    monkeypatch.setattr(ia, "transcribe", boom)
    r = client.post("/api/asr", files={"audio": ("clip.webm", WAV_BYTES, "audio/webm")})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is False
    assert body["message"]
    assert "text" not in body


def test_tts_success(client, with_key, monkeypatch):
    import app.clients.ilmu_tts as it
    monkeypatch.setattr(it, "synthesize", lambda *a, **k: b"MP3DATA")
    r = client.post("/api/tts", json={"text": "Walk to the library"})
    assert r.status_code == 200
    assert r.content == b"MP3DATA"
    assert r.headers["content-type"] == "audio/mpeg"


def test_tts_failure_is_honest(client, monkeypatch):
    """ILMU TTS down -> HTTP 200 {ok: false, message}, no made-up reply."""
    import app.clients.ilmu_tts as it
    def boom(*a, **k):
        raise RuntimeError("tts down")
    monkeypatch.setattr(it, "synthesize", boom)
    r = client.post("/api/tts", json={"text": "Hujan, how to go Library?"})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is False
    assert body["message"]
    assert "text" not in body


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
