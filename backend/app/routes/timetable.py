"""Timetable route: POST /timetable with photo, text, or draft+followUp."""

import json

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.clients import ilmu_chat
from app.fallbacks import timetable as fb
from app.services import timetable_reader

router = APIRouter(tags=["timetable"])

MAX_IMAGE_BYTES = 8 * 1024 * 1024


@router.post("/timetable")
async def timetable(
    photo: UploadFile | None = File(None),
    text: str = Form(None),
    draft: str = Form(None),
    followUp: str = Form(None),
):
    """Extract classes from a photo or text.

    If required info is missing, returns needsClarification + question.
    The frontend then re-posts with draft=<previous items JSON> and
    followUp=<the user's answer>; the answer is merged into the draft.
    """
    _validate_inputs(photo, text, draft, followUp)
    trace = []
    try:
        if draft and followUp:
            items = json.loads(draft)
            if not isinstance(items, list):
                raise ValueError("draft must be a JSON array")
            trace.insert(0, {"step": "clarification", "userAnswer": followUp[:200]})
            items = timetable_reader.merge_followup(items, followUp, trace)
        elif photo:
            img = await photo.read()
            if len(img) > MAX_IMAGE_BYTES:
                raise HTTPException(413, "photo too large (max 8 MB)")
            items = timetable_reader.extract_from_image(
                __import__("base64").b64encode(img).decode(), trace)
        elif text:
            items = timetable_reader.extract_from_text(text, trace)
            if not items:                      # fallback: regex parse
                items = fb.text_regex_fallback(text, trace)
        else:
            raise HTTPException(400, "send a photo file or text field (or draft+followUp)")
    except HTTPException:
        raise
    except Exception as e:
        items = fb.text_regex_fallback(text, trace) if text and not draft else []
        if not items or timetable_reader.validate_items(items):
            # Prepared sample week with fallback: true — never a hard 5xx.
            return fb.timetable_failure(trace, str(e))

    items, next_class, unresolved = timetable_reader.enrich(items, trace)
    missing = timetable_reader.validate_items(items)
    resp = {"items": items, "nextClass": next_class, "unresolved": unresolved,
            "trace": trace, "source": "photo" if photo else
            ("clarification" if draft else "text")}
    if missing:
        resp["needsClarification"] = True
        resp["clarification"] = {"missingByItem": missing,
                                 "question": timetable_reader.clarification_question(missing)}
        resp["draft"] = items              # frontend echoes this back with followUp
    return resp


def _validate_inputs(photo, text, draft, followUp):
    """Request-body validation: field sizes and JSON shape only."""
    if photo is not None and photo.content_type and not photo.content_type.startswith("image/"):
        raise HTTPException(415, "photo must be an image file")
    if text is not None and len(text) > 20000:
        raise HTTPException(413, "text too long (max 20000 chars)")
    if draft:
        if not followUp:
            raise HTTPException(400, "draft requires followUp")
        if len(draft) > 100000 or len(followUp) > 2000:
            raise HTTPException(413, "draft or followUp too long")
        try:
            parsed = json.loads(draft)
        except json.JSONDecodeError:
            raise HTTPException(400, "draft must be a JSON array")
        if not isinstance(parsed, list):
            raise HTTPException(400, "draft must be a JSON array")
    elif followUp:
        raise HTTPException(400, "followUp requires draft")
