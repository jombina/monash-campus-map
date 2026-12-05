"""Prepared-case matching for /snap, /ask, /api/asr and /timetable.

One module decides whether an incoming request is one of the two demo
inputs whose answer is already prepared:

- /snap and /timetable photo: byte-for-byte the bundled sample timetable
  screenshot (backend/app/fallbacks/sample_timetable.png).
- /ask and /api/asr (after transcription): a question about getting to
  the Library from Auditorium 2 in the rain ("Hujan, from Aud 2 how to
  go Library tak basah?").

Route files never contain matching logic — they call is_sample_image()
/ is_prepared_question() and pick the prepared answer or the real ILMU
call. Nothing here performs I/O beyond reading the bundled image.
"""

import base64
import hashlib
import re
from pathlib import Path

_SAMPLE_IMAGE = Path(__file__).resolve().parent.parent / "fallbacks" / "sample_timetable.png"

SAMPLE_IMAGE_SHA256 = hashlib.sha256(_SAMPLE_IMAGE.read_bytes()).hexdigest()


def sample_image_bytes() -> bytes:
    """The bundled sample timetable screenshot (tests post it as an upload)."""
    return _SAMPLE_IMAGE.read_bytes()


def is_sample_image(data: bytes) -> bool:
    """True when the uploaded photo is exactly the sample timetable image."""
    return bool(data) and hashlib.sha256(data).hexdigest() == SAMPLE_IMAGE_SHA256


# The demo question: getting to the Library from Auditorium 2, usually with
# the rain noted ("Hujan, from Aud 2 how to go Library tak basah?"). The
# voice demo says it in one long breath; matching must catch both the short
# text form and the long spoken form. Weather is not required — the prepared
# answer (covered bridge) is right for Aud 2 -> Library either way.
_FROM_AUD2 = re.compile(r"\baud(itorium)?\s*2\b")
_TO_LIBRARY = re.compile(r"\blibrar(y|ari)\b|\bperpustakaan\b")


def is_prepared_question(question: str) -> bool:
    """True for a 'how do I get to the Library from Aud 2' question
    (text or voice, English/Malay/rojak)."""
    q = (question or "").lower()
    if not q:
        return False
    return bool(_FROM_AUD2.search(q) and _TO_LIBRARY.search(q))
