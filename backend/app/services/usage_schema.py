"""Usage event payload: validation and size caps only."""

import json

from pydantic import BaseModel, Field, field_validator

EVENTS = ("session_start", "timetable_added", "route_viewed", "route_started", "arrived", "helped",
          "tour_step", "tour_skipped")
MAX_PROPS_KEYS = 12
MAX_PROPS_BYTES = 1024
MAX_BODY_BYTES = 4096


class UsageEvent(BaseModel):
    sessionId: str = Field(..., min_length=8, max_length=64, pattern=r"^[A-Za-z0-9-]+$")
    event: str = Field(..., max_length=32)
    props: dict = Field(default_factory=dict)
    ts: int = Field(..., ge=1_600_000_000_000, le=4_000_000_000_000)  # epoch ms

    @field_validator("event")
    @classmethod
    def known_event(cls, v: str) -> str:
        if v not in EVENTS:
            raise ValueError("unknown event")
        return v

    @field_validator("props")
    @classmethod
    def small_flat_props(cls, v: dict) -> dict:
        if len(v) > MAX_PROPS_KEYS:
            raise ValueError("too many props")
        for val in v.values():
            if not (val is None or isinstance(val, (str, int, float, bool))):
                raise ValueError("props must be flat")
        if len(json.dumps(v)) > MAX_PROPS_BYTES:
            raise ValueError("props too large")
        return v
