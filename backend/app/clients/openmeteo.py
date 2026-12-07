"""Open-Meteo weather client (https://open-meteo.com, no API key).

Two endpoints, combined in one snapshot for Monash Malaysia:
- forecast: current apparent_temperature, temperature_2m,
  relative_humidity_2m, precipitation plus minutely_15 precipitation and
  precipitation_probability for the next 2 hours.
- air-quality: current pm2_5.

Requires attribution "Weather data by Open-Meteo.com" (open-meteo.com/en/terms).
Raises RuntimeError on HTTP/parse failure so /weather/now can fall back to MET
Malaysia.
"""

import requests

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"

# Monash Malaysia, Bandar Sunway
LAT = 3.0640
LNG = 101.6000

TIMEOUT_S = 8

MINUTES_AHEAD = 120

# Open-Meteo throttles anonymous traffic from shared cloud IPs; a named client
# is the documented courtesy and helps avoid being grouped with scrapers.
HEADERS = {"User-Agent": "naung-campus-map/1.0 (+https://open-meteo.com/en/terms)"}


def _get(url: str, params: dict) -> dict:
    resp = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT_S)
    resp.raise_for_status()
    return resp.json()


def _get_retry(url: str, params: dict) -> dict:
    try:
        return _get(url, params)
    except requests.RequestException:
        return _get(url, params)


def failure_reason(exc: Exception) -> str:
    """Short, secret-free label for why the call failed (shown in the payload)."""
    resp = getattr(exc, "response", None)
    if resp is not None and getattr(resp, "status_code", None):
        return f"http {resp.status_code}"
    return type(exc).__name__


def weather_now() -> dict:
    """Snapshot for routing: current values + 15-min precipitation slots.

    Returns {feelsLikeC, tempC, humidityPct, precipitationMm, pm25, slots}
    where slots is [{minute, precipitationMm, probabilityPct}] for the next
    2 hours in 15-min steps (values can be None if Open-Meteo omitted them).
    Raises RuntimeError if the forecast call fails; the air-quality call is
    optional so haze just stays undetected when it is down.
    """
    forecast = _get_retry(FORECAST_URL, {
        "latitude": LAT,
        "longitude": LNG,
        "current": ("apparent_temperature,temperature_2m,"
                    "relative_humidity_2m,precipitation"),
        "minutely_15": "precipitation,precipitation_probability",
        "forecast_minutely_15": MINUTES_AHEAD,
        "timezone": "Asia/Kuala_Lumpur",
    })

    try:
        pm25 = _get(AIR_QUALITY_URL, {
            "latitude": LAT,
            "longitude": LNG,
            "current": "pm2_5",
            "timezone": "Asia/Kuala_Lumpur",
        })["current"]["pm2_5"]
    except (requests.RequestException, KeyError, TypeError):
        pm25 = None

    current = forecast.get("current") or {}
    minute = forecast.get("minutely_15") or {}
    series = minute.get("time") or []
    precip = minute.get("precipitation") or []
    prob = minute.get("precipitation_probability") or []

    slots = []
    for i, stamp in enumerate(series):
        slots.append({
            "time": stamp,
            "minute": 15 * i,
            "precipitationMm": precip[i] if i < len(precip) else None,
            "probabilityPct": prob[i] if i < len(prob) else None,
        })

    return {
        "feelsLikeC": current.get("apparent_temperature"),
        "tempC": current.get("temperature_2m"),
        "humidityPct": current.get("relative_humidity_2m"),
        "precipitationMm": current.get("precipitation"),
        "pm25": pm25,
        "slots": slots,
    }
