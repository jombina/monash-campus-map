"""Voice routes: ASR, TTS, embeddings, rerank, and cached navigation audio.

Prefix /api: /api/asr, /api/tts, /api/embeddings, /api/rerank, /api/audio.
ASR/TTS failures are reported honestly ({"ok": false, ...}) — no prepared
fake answers.
"""

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel, Field

from app.clients import ilmu_asr, ilmu_embed, ilmu_tts
from app.data import loaders
from app.fallbacks import voice as fb

router = APIRouter(prefix="/api", tags=["voice"])

MAX_AUDIO_BYTES = 15 * 1024 * 1024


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
    """Transcribe an audio clip -> {text}."""
    if audio.content_type and not (audio.content_type.startswith("audio/")
                                   or audio.content_type == "video/webm"):
        raise HTTPException(415, "audio file required")
    data = await audio.read()
    if not data:
        raise HTTPException(400, "audio file is empty")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "audio too large (max 15 MB)")
    try:
        text = ilmu_asr.transcribe(
            data, filename=audio.filename or "audio.webm",
            content_type=audio.content_type or "audio/webm")
    except Exception as e:
        # Honest failure: HTTP 200, ok=false, no made-up transcription.
        return {"ok": False, "message": f"ILMU transcription is unavailable right now. ({str(e)[:120]})"}
    return {"text": text}


@router.post("/tts")
def tts(body: TTSBody):
    """Synthesize speech -> mp3 audio response."""
    try:
        audio_bytes = ilmu_tts.synthesize(
            body.text, voice=body.voice, language=body.language, speed=body.speed)
    except Exception as e:
        # Honest failure: HTTP 200, ok=false, no made-up reply text.
        return {"ok": False, "message": f"ILMU speech synthesis is unavailable right now. ({str(e)[:120]})"}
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
