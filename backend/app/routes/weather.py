"""Weather route: GET /weather/now — live weather mode for the frontend.

Serves from a 10-minute in-memory cache so pollers stay cheap. If Open-Meteo
fails, falls back to the MET Malaysia forecast and still returns a valid mode
(a freshie must never see "offline").
"""

import logging
import time
from datetime import datetime, timezone

from fastapi import APIRouter

from app.clients import metmalaysia, openmeteo
from app.services import weather_mode

router = APIRouter(tags=["weather"])

CACHE_TTL_S = 600
# A fallback is cached briefly so the next request soon retries Open-Meteo
# (a cold-start timeout must not pin the poorer source for 10 minutes).
FALLBACK_TTL_S = 60
logger = logging.getLogger("uvicorn.error")
_cache: dict = {"at": 0.0, "payload": None}


@router.get("/weather/now")
def weather_now():
    now = time.time()
    payload = _cache["payload"]
    ttl = FALLBACK_TTL_S if payload and payload["source"] == "metmalaysia" else CACHE_TTL_S
    if payload and now - _cache["at"] < ttl:
        return _cache["payload"]

    reason: list[str] = []
    payload = _from_openmeteo(reason) or _from_metmalaysia(reason[0] if reason else None)
    _cache["payload"] = payload
    _cache["at"] = now
    return payload


def _from_openmeteo(reason: list[str]) -> dict | None:
    try:
        data = openmeteo.weather_now()
    except Exception as e:  # any failure falls back
        logger.warning("open-meteo failed: %s", str(e)[:200])
        reason.append(openmeteo.failure_reason(e))
        return None

    decided = weather_mode.decide_mode(
        feels_like_c=data.get("feelsLikeC"),
        precipitation_mm=data.get("precipitationMm"),
        pm25=data.get("pm25"),
        slots=data.get("slots"),
    )
    return {
        "mode": decided["mode"],
        "feelsLike": data.get("feelsLikeC"),
        "humidity": data.get("humidityPct"),
        "pm25": data.get("pm25"),
        "rainInMinutes": decided["rainInMinutes"],
        "line": decided["line"],
        "source": "open-meteo",
        "updatedAt": _now_iso(),
    }


_MODE_BY_MET = {"rain": "Rain", "haze": "Haze"}


def _from_metmalaysia(reason: str | None = None) -> dict:
    try:
        forecast = metmalaysia.current_forecast()
        mode = _MODE_BY_MET.get(forecast.get("condition"), "Clear")
        line = ("Rain expected, stay under cover" if mode == "Rain" else
                "Haze reported, go indoors" if mode == "Haze" else None)
    except RuntimeError:
        mode, line = "Clear", None
    return {
        "mode": mode,
        "feelsLike": None,
        "humidity": None,
        "pm25": None,
        "rainInMinutes": None,
        "line": line,
        "source": "metmalaysia",
        "reason": reason,
        "updatedAt": _now_iso(),
    }


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
