"""Ask route: POST /ask — rojak question -> weather-aware route answer.

The route validates the input (text field or audio clip; audio is
transcribed with ILMU ASR first) and runs the tool-calling agent
(app/services/agent.py): ilmu-v3.1 calls findPlace / planRoute / getWeather
as needed, then writes one short reply. Any ILMU/MetMalaysia failure falls
back to the prepared answer ("fallback": true, logs only) — never a hard 5xx.
"""

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.clients import ilmu_asr
from app.fallbacks import ask as fb
from app.services import agent

router = APIRouter(tags=["ask"])

MAX_AUDIO_BYTES = 15 * 1024 * 1024


@router.post("/ask")
async def ask(audio: UploadFile | None = File(None),
              text: str = Form(None),
              speak: bool = Form(False)):
    """Rojak question (text or audio clip) -> weather-aware route reply."""
    trace = []
    try:
        if audio is not None:
            question = await _transcribe(audio, trace)
        elif text:
            if len(text) > 2000:
                raise HTTPException(413, "text too long (max 2000 chars)")
            question = text.strip()
            trace.append({"step": "heard", "input": "text",
                          "preview": question[:200]})
        else:
            raise HTTPException(400, "send an audio file or a text field")
        return agent.run(question, speak=speak, trace=trace)
    except HTTPException:
        raise
    except Exception as e:
        return fb.ask_failure(trace, str(e))


async def _transcribe(audio: UploadFile, trace: list) -> str:
    if audio.content_type and not (audio.content_type.startswith("audio/")
                                   or audio.content_type == "video/webm"):
        raise HTTPException(415, "audio file required")
    data = await audio.read()
    if not data:
        raise HTTPException(400, "audio file is empty")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "audio too large (max 15 MB)")
    import time
    t0 = time.time()
    question = ilmu_asr.transcribe(
        data, filename=audio.filename or "audio.webm",
        content_type=audio.content_type or "audio/webm")
    trace.append({"step": "heard", "input": "audio",
                  "ms": round((time.time() - t0) * 1000),
                  "preview": (question or "")[:200]})
    if not question or not question.strip():
        raise RuntimeError("asr returned empty text")
    return question.strip()
