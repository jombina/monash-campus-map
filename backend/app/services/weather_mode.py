"""Pure weather-mode decision: Open-Meteo numbers -> Rain/Haze/Hot/Clear.

No I/O here so the thresholds can be unit-tested directly. Priority
Rain > Haze > Hot > Clear.
"""

RAIN_NOW_MM = 0.2
RAIN_PROB_PCT = 60
RAIN_HORIZON_MIN = 60
HAZE_PM25 = 55
HOT_FEELS_C = 33


def decide_mode(feels_like_c=None, precipitation_mm=None, pm25=None, slots=()):
    """Decide {mode, rainInMinutes, line} from one weather snapshot.

    slots: [{minute, precipitationMm, probabilityPct}] 15-min steps.
    rainInMinutes is the offset of the first wet slot within 60 min (rain now
    counts as 0), or None. line is a short action hint, or None when clear.
    """
    slots = [s for s in slots if s]

    now_mm = _num(precipitation_mm)
    raining_now = now_mm is not None and now_mm > RAIN_NOW_MM

    rain_in_minutes = None
    for s in slots:
        if s.get("minute", 0) > RAIN_HORIZON_MIN:
            break
        mm = _num(s.get("precipitationMm"))
        pct = _num(s.get("probabilityPct"))
        if (mm is not None and mm > 0) or (pct is not None and pct >= RAIN_PROB_PCT):
            rain_in_minutes = s.get("minute", 0)
            break
    if raining_now and rain_in_minutes is None:
        rain_in_minutes = 0

    if raining_now or rain_in_minutes is not None:
        if raining_now:
            line = "Raining now, stay under cover"
        else:
            line = f"Rain in {rain_in_minutes} min, leave now"
        return {"mode": "Rain", "rainInMinutes": rain_in_minutes, "line": line}

    pm = _num(pm25)
    if pm is not None and pm >= HAZE_PM25:
        return {"mode": "Haze", "rainInMinutes": None, "line": f"Haze PM2.5 {pm:g}, go indoors"}

    feels = _num(feels_like_c)
    if feels is not None and feels >= HOT_FEELS_C:
        return {"mode": "Hot", "rainInMinutes": None, "line": f"Feels like {feels:g}°C, stay under cover"}

    return {"mode": "Clear", "rainInMinutes": None, "line": None}


def _num(v):
    """Open-Meteo omits fields instead of sending null; None means unknown."""
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None
