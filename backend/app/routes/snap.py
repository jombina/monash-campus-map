"""Snap route: POST /snap — photo of surroundings -> inferred position.

Matching logic lives in app/services/prepared_match.py: the bundled sample
timetable screenshot gets the prepared answer ("source": "prepared", no
ILMU call). Any other photo calls ILMU vision; on failure the route
answers HTTP 200 with {"ok": false, ...} — never a faked position.
"""

import base64

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.clients import ilmu_vision
from app.fallbacks import snap as prepared
from app.services import room_matcher
from app.services.prepared_match import is_sample_image, prepared_photo_poi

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
    if is_sample_image(img):
        trace.append({"step": "answer", "source": "prepared",
                      "photo": "sample-timetable"})
        return prepared.prepared_snap(trace)
    poi_id = prepared_photo_poi(img)
    if poi_id is not None:
        return prepared.prepared_place_snap(poi_id, trace)

    try:
        seen = ilmu_vision.identify_location(base64.b64encode(img).decode(), trace)
        if seen is None:
            raise ValueError("no JSON in vision output")
    except Exception as e:
        # Honest failure: HTTP 200, ok=false, no made-up position.
        trace.append({"step": "failed", "reason": "ilmu-unavailable",
                      "detail": str(e)[:200]})
        return {"ok": False, "trace": trace,
                "message": "ILMU couldn't identify that photo right now."}

    candidates = room_matcher.snap_position(seen)
    if not candidates:
        return {"position": None, "candidates": [],
                "message": "Could not identify the location. Try a photo showing a room door display or a clear landmark.",
                "seen": seen, "trace": trace}
    return {"position": candidates[0], "candidates": candidates, "seen": seen,
            "trace": trace}
