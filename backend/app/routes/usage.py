"""Usage routes: POST /usage (User mode events), GET /usage/summary.

POST always answers 204: a bad or oversized payload is ignored, never shown
to the user. Storage runs after the response as a background task.
"""

from fastapi import APIRouter, BackgroundTasks, Request, Response
from pydantic import ValidationError

from app.services import usage_store
from app.services.usage_schema import MAX_BODY_BYTES, UsageEvent

router = APIRouter(tags=["usage"])


@router.post("/usage", status_code=204)
async def usage(request: Request, background: BackgroundTasks):
    raw = await request.body()
    if 0 < len(raw) <= MAX_BODY_BYTES:
        try:
            background.add_task(usage_store.record, UsageEvent.model_validate_json(raw))
        except ValidationError:
            pass
    return Response(status_code=204)


@router.get("/usage/summary")
def usage_summary():
    return usage_store.summary()
