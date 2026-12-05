"""Voice routes: ASR, TTS, embeddings, rerank, and cached navigation audio.

Prefix /api: /api/asr, /api/tts, /api/embeddings, /api/rerank, /api/audio.
ASR/TTS failures are reported honestly ({"ok": false, ...}) — no prepared
fake answers.
"""

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel, Field

import logging

logger = logging.getLogger("uvicorn.error")

from app.clients import ilmu_asr, ilmu_embed, ilmu_tts
from app.data import loaders
from app.fallbacks import voice as fb

router = APIRouter(prefix="/api", tags=["voice"])

MAX_AUDIO_BYTES = 5 * 1024 * 1024
MIN_AUDIO_BYTES = 1024

# Chrome/Android send webm (sometimes tagged video/webm); iPhone Safari
# records mp4 audio (.m4a). English, Malay and Mandarin may be mixed, so no
# language parameter is sent to ILMU.
_ALLOWED_AUDIO_TYPES = ("audio/webm", "video/webm", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/aac", "audio/mpeg", "audio/wav")


def _audio_error(status: int, message: str) -> JSONResponse:
    return JSONResponse({"ok": False, "message": message}, status_code=status)


class TTSBody(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    voice: str = Field("voice_1", max_length=64)
    language: str = Field("en", max_length=8)
    speed: float = Field(1.0, ge=0.5, le=3.0)


class EmbeddingsBody(BaseModel):
    input: str | list[str] = Field(..., max_length=100000)


class RerankBody(BaseModel):
    query: str = Field(..., min_length=1, max_length=5000)
    documents: list[str] = Field(..., min_length=1, max_length=1000)
    top_n: int | None = Field(None, ge=1, le=1000)


@router.post("/asr")
async def asr(audio: UploadFile = File(...)):
    """Transcribe a phone audio clip -> {ok, text, source} or {ok: false}."""
    ct = (audio.content_type or "").split(";")[0].strip().lower()
    if ct and ct not in _ALLOWED_AUDIO_TYPES:
        return _audio_error(415, "audio file required (webm or mp4/m4a)")
    data = await audio.read()
    if len(data) < MIN_AUDIO_BYTES:
        return _audio_error(400, "audio clip is too short to transcribe")
    if len(data) > MAX_AUDIO_BYTES:
        return _audio_error(413, "audio clip too large (max 5 MB)")
    filename = audio.filename or ("recording.m4a" if ct in ("audio/mp4", "audio/m4a", "audio/x-m4a") else "audio.webm")
    if not filename.lower().endswith((".webm", ".m4a", ".mp4", ".mp3", ".wav")):
        filename += ".webm" if "webm" in ct or not ct else ".m4a"
    try:
        text = ilmu_asr.transcribe(data, filename=filename, content_type=ct or "audio/webm")
    except Exception as e:
        # Honest failure: HTTP 200, ok=false, no made-up transcription.
        logger.warning("asr failed: %s", str(e)[:200])
        return {"ok": False, "message": "Transcription is unavailable right now."}
    return {"ok": True, "text": text, "source": "ilmu"}


@router.post("/tts")
def tts(body: TTSBody):
    """Synthesize speech -> mp3 audio response."""
    try:
        audio_bytes = ilmu_tts.synthesize(
            body.text, voice=body.voice, language=body.language, speed=body.speed)
    except Exception as e:
        # Honest failure: HTTP 200, ok=false, no made-up reply text.
        logger.warning("tts failed: %s", str(e)[:200])
        return {"ok": False, "message": "Speech synthesis is unavailable right now."}
    return Response(content=audio_bytes, media_type="audio/mpeg")


@router.post("/embeddings")
def embeddings(body: EmbeddingsBody):
    """Embed one string or a list of strings -> {embeddings, dimensions}."""
    texts = [body.input] if isinstance(body.input, str) else body.input
    if not texts:
        raise HTTPException(400, "input must contain at least one string")
    try:
        vectors = ilmu_embed.embed(texts)
    except Exception as e:
        raise HTTPException(502, {"error": "embedding failed", "detail": str(e)[:200]})
    return {"embeddings": vectors,
            "dimensions": len(vectors[0]) if vectors else 0}


@router.post("/rerank")
def rerank(body: RerankBody):
    """Rerank documents against a query -> {results}."""
    try:
        results = ilmu_embed.rerank(body.query, body.documents, top_n=body.top_n)
    except Exception as e:
        raise HTTPException(502, {"error": "rerank failed", "detail": str(e)[:200]})
    return {"results": results}


@router.get("/audio")
def audio(text: str = ""):
    """Navigation audio for a text; ILMU TTS (mp3, cached on disk)."""
    text = text.strip()
    if not text:
        raise HTTPException(400, {"error": "Missing 'text' query parameter."})
    if len(text) > 5000:
        raise HTTPException(413, "text too long (max 5000 chars)")

    # English is forced for all navigation audio; include the language in the
    # cache key so audio synthesized under a previous language is never reused.
    lang = "en"
    key = fb.audio_cache_key(text, lang)
    path = loaders.AUDIO_CACHE_DIR / key
    if not path.with_suffix(".mp3").exists():
        try:
            content = ilmu_tts.synthesize(text, language=lang)
            path.with_suffix(".mp3").write_bytes(content)
        except Exception as exc:  # surface TTS failure to the client
            return JSONResponse({"error": f"TTS synthesis failed: {exc}"}, status_code=502)
    return FileResponse(path.with_suffix(".mp3"), media_type="audio/mpeg")
