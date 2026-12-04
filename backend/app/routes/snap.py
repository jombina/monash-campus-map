"""Snap route: POST /snap — photo of surroundings -> inferred position."""

import base64

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.clients import ilmu_vision
from app.fallbacks import snap as fb
from app.services import room_matcher

router = APIRouter(tags=["snap"])

MAX_IMAGE_BYTES = 8 * 1024 * 1024


@router.post("/snap")
async def snap(photo: UploadFile = File(...)):
    """Photo of surroundings -> inferred position (building/level/node)."""
    if photo.content_type and not photo.content_type.startswith("image/"):
        raise HTTPException(415, "photo must be an image file")
    img = await photo.read()
    if not img:
        raise HTTPException(400, "photo file is empty")
    if len(img) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "photo too large (max 8 MB)")

    trace = []
    try:
        seen = ilmu_vision.identify_location(base64.b64encode(img).decode(), trace)
        if seen is None:
            raise ValueError("no JSON in vision output")
    except Exception as e:
        # Prepared answer with fallback: true (logs only) — never a hard 5xx.
        return fb.snap_failure(trace, str(e))

    candidates = room_matcher.snap_position(seen)
    if not candidates:
        return {"position": None, "candidates": [],
                "message": "Could not identify the location. Try a photo showing a room door display or a clear landmark.",
                "seen": seen, "trace": trace}
    return {"position": candidates[0], "candidates": candidates, "seen": seen,
            "trace": trace}
