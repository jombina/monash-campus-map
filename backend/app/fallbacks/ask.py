"""Prepared /ask answer for the demo case: Library question from Aud 2.

Returned with "source": "prepared" when the question matches the prepared
case (app/services/prepared_match.py). Never used on ILMU failure — a
failed ILMU call is reported honestly as {"ok": false, ...} by the route.
"""

import json
from pathlib import Path

_ROUTE_FILE = Path(__file__).resolve().parent / "route_aud2_to_library.json"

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


def _prepared_route() -> dict:
    """Full fastest + covered options for the standard scenario."""
    with open(_ROUTE_FILE, encoding="utf-8") as f:
        return json.load(f)


def prepared_ask(trace: list | None = None) -> dict:
    """Prepared weather-aware answer: covered route via the B6A-B7 L3 bridge."""
    if trace is not None:
        trace.append({"step": "answer", "source": "prepared"})
    route = _prepared_route()
    return {
        "reply": _REPLY,
        "chosen": "covered",
        "options": {"fastest": route["fastest"],
                    "covered": route["covered"]},
        "from": route["from"],
        "to": route["to"],
        "weather": _PREPARED_WEATHER,
        "audioUrl": None,
        "trace": trace if trace is not None else [],
        "source": "prepared",
    }
