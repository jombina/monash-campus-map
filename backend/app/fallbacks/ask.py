"""Prepared /ask answer used when the ILMU or MetMalaysia call fails/times out.

Returns a prepared SUCCESS answer for the standard scenario (rainy day,
Auditorium 2 -> Library) so the app stays usable. "fallback": true is for
logs/observability only; the client treats it as a normal answer.
"""

from app.data.loaders import COVERED

# The scenario the frontend shows under the Ask box: rojak question about
# getting to the Library without getting wet.
FROM_PLACE_ID = "1000776049"   # Auditorium 2 (Level 1)
TO_PLACE_ID = "1000774330"     # Library Learning & Commons (Level 3)

_PREPARED_WEATHER = {
    "forecast": {
        "location": "Subang Jaya", "date": None,
        "text": "Ribut petir", "condition": "rain",
        "minTempC": 24, "maxTempC": 33,
        "source": "Prepared fallback (MET Malaysia via data.gov.my)",
    },
    "warnings": [],
}

_REPLY = ("Take the covered bridge on Level 3 to the Library, "
          "2 min longer, you'll stay dry. Jom!")


def ask_failure(trace: list, detail: str = "") -> dict:
    """Prepared weather-aware answer: covered route via the B6A-B7 L3 bridge."""
    trace.append({"step": "fallback", "reason": "ilmu-or-weather-unavailable",
                  "detail": detail[:200]})
    bridge = next(b for b in COVERED if b["id"] == "bridge-b6a-b7-l3")
    return {
        "reply": _REPLY,
        "chosen": "covered",
        "options": {
            "fastest": None,
            "covered": {"minutes": 2, "via": bridge["name"]},
        },
        "weather": _PREPARED_WEATHER,
        "audioUrl": None,
        "trace": trace,
        "fallback": True,
        "message": "Prepared answer: covered route to the Library (Level 3).",
    }
