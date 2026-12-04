"""MetMalaysia weather API client via data.gov.my (open data, CC BY 4.0).

Two endpoints, both public (no key):
- /weather/forecast  — 7-day daily forecast; conditions in Bahasa Melayu
  ("Ribut petir" = thunderstorm, "Hujan" = rain, "Berjerebu" = haze,
  "Tiada Hujan" = no rain), filtered to the campus town (Subang Jaya).
- /weather/warning   — live severe-weather warnings (bilingual).

Conditions are classified into rain / haze / clear categories so the routing
agent can prefer covered paths. Raises RuntimeError on HTTP/parse failure so
callers can fall back to a prepared answer.
"""

from datetime import date, datetime

import requests

FORECAST_URL = "https://api.data.gov.my/weather/forecast"
WARNING_URL = "https://api.data.gov.my/weather/warning"

# Campus (Monash Malaysia, Bandar Sunway) sits in the Subang Jaya forecast town.
LOCATION_NAME = "Subang Jaya"

TIMEOUT_S = 10

# Forecast text -> routing category. BM phrasings from the MetMalaysia feed;
# negations ("Tiada Hujan" = no rain) are checked first so they never map to
# rain, and a missing/unknown forecast never maps to rain or haze.
_NO_RAIN = ("tiada hujan", "no rain")
_RAIN = ("ribut", "hujan", "thunder", "rain")
_HAZE = ("jerebu", "haze")

_FORECAST_CACHE_S = 600          # 10 min: forecasts change at most daily
_cache: dict = {"at": 0.0, "forecast": None, "warning": None}


def classify(text: str) -> str:
    """Forecast text -> "rain" | "haze" | "clear"."""
    t = (text or "").lower()
    if any(k in t for k in _NO_RAIN):
        return "clear"
    if any(k in t for k in _HAZE):
        return "haze"
    if any(k in t for k in _RAIN):
        return "rain"
    return "clear"


def _time_of_day_forecast(entry: dict) -> str:
    """The forecast slot covering 'now' (fallback: the daily summary)."""
    hour = datetime.now().hour
    slot = ("morning_forecast" if 6 <= hour < 12 else
            "afternoon_forecast" if 12 <= hour < 19 else
            "night_forecast")
    return entry.get(slot) or entry.get("summary_forecast") or ""


def _request(url: str, params: dict) -> dict:
    resp = requests.get(url, params=params, timeout=TIMEOUT_S)
    resp.raise_for_status()
    data = resp.json()
    if not isinstance(data, list) or not data:
        raise RuntimeError(f"metmalaysia returned no entries from {url}")
    return data


def current_forecast() -> dict:
    """Today's Subang Jaya forecast, classified for routing.

    Returns {location, date, text, condition, minTempC, maxTempC, source}.
    Serves from a 10-minute cache to keep /ask fast. Raises RuntimeError on
    failure so callers can use the prepared fallback.
    """
    now = datetime.now().timestamp()
    if _cache["forecast"] and now - _cache["at"] < _FORECAST_CACHE_S:
        return _cache["forecast"]

    entries = _request(FORECAST_URL, {
        "contains": f"{LOCATION_NAME}@location__location_name", "limit": 1})
    today = date.today().isoformat()
    entry = next((e for e in entries if e.get("date") == today), entries[0])
    text = _time_of_day_forecast(entry)
    forecast = {
        "location": (entry.get("location") or {}).get("location_name"),
        "date": entry.get("date"),
        "text": text,
        "condition": classify(text),
        "minTempC": entry.get("min_temp"),
        "maxTempC": entry.get("max_temp"),
        "source": "MET Malaysia via data.gov.my",
    }
    _cache["forecast"] = forecast
    _cache["at"] = now
    return forecast


def active_warnings() -> list:
    """Active MetMalaysia warnings relevant to Selangor (heading + text)."""
    entries = _request(WARNING_URL, {"limit": 10})
    warnings = []
    now = datetime.now().timestamp()
    for w in entries:
        try:
            valid_to = w.get("valid_to")
            if valid_to and datetime.fromisoformat(valid_to).timestamp() < now:
                continue
        except (TypeError, ValueError):
            pass
        text = " ".join(filter(None, [w.get("heading_en"), w.get("text_en")]))
        # campus-relevant only: the feed lists warnings for all of Malaysia
        if any(state in text for state in ("Selangor", "Selatan", "Perlis & Kedah • Penang • Perak • Selangor")):
            warnings.append({
                "title": (w.get("warning_issue") or {}).get("title_en"),
                "heading": w.get("heading_en"),
                "text": w.get("text_en", "")[:300],
                "valid_to": w.get("valid_to"),
            })
    return warnings


def weather_now() -> dict:
    """Combined forecast + warnings snapshot for the routing agent."""
    return {
        "forecast": current_forecast(),
        "warnings": active_warnings(),
    }
