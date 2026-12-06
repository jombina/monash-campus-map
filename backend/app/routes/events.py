"""Event routes: POST /event, GET /events, DELETE /events."""

import json

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile

from app.data import loaders
from app.fallbacks import events as fb
from app.services import event_reader
from app.services.prepared_match import is_sample_poster

router = APIRouter(tags=["events"])

MAX_IMAGE_BYTES = 8 * 1024 * 1024


@router.post("/event")
async def event(
    photo: UploadFile | None = File(None),
    text: str = Form(None),
    draft: str = Form(None),
    followUp: str = Form(None),
):
    """Extract events from a poster photo or text, resolve venues.

    Same clarification contract as /timetable: response carries
    needsClarification + draft; re-post with draft+followUp to fill gaps.
    """
    _validate_inputs(photo, text, draft, followUp)
    trace = []
    try:
        if draft and followUp:
            items = json.loads(draft)
            if not isinstance(items, list):
                raise ValueError("draft must be a JSON array")
            trace.insert(0, {"step": "clarification", "userAnswer": followUp[:200]})
            items = event_reader.merge_followup(items, followUp, trace)
        elif photo:
            img = await photo.read()
            if len(img) > MAX_IMAGE_BYTES:
                raise HTTPException(413, "photo too large (max 8 MB)")
            if is_sample_poster(img):
                return _prepared_poster(trace)
            items = event_reader.extract_from_image(
                __import__("base64").b64encode(img).decode(), trace)
        elif text:
            items = event_reader.extract_from_text(text, trace)
        else:
            raise HTTPException(400, "send a photo file or text field (or draft+followUp)")
    except HTTPException:
        raise
    except Exception as e:
        # Honest failure: HTTP 200, ok=false, no made-up sample event.
        return fb.event_failure(trace, str(e))

    # resolve venues -> lat/lng
    items = [_normalize(e) for e in items]
    unresolved = event_reader.resolve_venues(items, trace)

    # persist into the event store (append, de-dup by name+date+venue)
    saved = len(loaders.load_events())
    if not (draft and followUp):           # don't re-append during clarification merge
        saved = event_reader.save_resolved(items)

    missing = event_reader.validate_events(items)
    resp = {"items": items, "unresolved": unresolved, "trace": trace,
            "saved": saved, "source": "photo" if photo else
            ("clarification" if draft else "text")}
    if missing:
        resp["needsClarification"] = True
        resp["clarification"] = {"missingByItem": missing,
                                 "question": event_reader.event_clarification_question(missing)}
        resp["draft"] = items
    return resp


@router.get("/events")
def list_events(period: str = Query("all", pattern="^(today|7d|2w|1m|all)$")):
    """Saved events. period = today | 7d | 2w | 1m | all."""
    return {"events": event_reader.filter_by_period(loaders.load_events(), period)}


@router.delete("/events")
def delete_events(eventName: str = "", date: str = "", roomId: str = ""):
    """Delete saved events by name+date+roomId (all optional filters)."""
    if not loaders.EVENTS_FILE.exists():
        return {"deleted": 0, "saved": 0}
    before = loaders.load_events()
    saved = event_reader.delete_matching(eventName=eventName, date=date, roomId=roomId)
    return {"deleted": len(before) - saved, "saved": saved}


def _prepared_poster(trace: list) -> dict:
    """Sample poster: placed without ILMU and not saved to the shared store,
    so every visitor trying the sample doesn't add rows for everyone."""
    items = fb.prepared_poster(trace)
    unresolved = event_reader.resolve_venues(items, trace)
    return {"items": items, "unresolved": unresolved, "trace": trace,
            "saved": len(loaders.load_events()), "source": "prepared"}


def _normalize(it: dict) -> dict:
    return {
        "eventName": str(it.get("eventName", "")).strip(),
        "venue": str(it.get("venue", "")).strip(),
        "date": str(it.get("date", "")).strip(),
        "time": str(it.get("time", "")).strip(),
        "organizer": str(it.get("organizer", "")).strip(),
    }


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
