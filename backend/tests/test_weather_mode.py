"""Tests for the pure weather-mode decision (Rain > Haze > Hot > Clear)."""

from app.services.weather_mode import decide_mode


def slot(minute, mm=0.0, pct=None):
    return {"minute": minute, "precipitationMm": mm, "probabilityPct": pct}


def test_clear_when_calm():
    got = decide_mode(feels_like_c=31.0, precipitation_mm=0.0, pm25=20,
                      slots=[slot(0), slot(15), slot(30), slot(45)])
    assert got == {"mode": "Clear", "rainInMinutes": None, "line": None}


def test_hot_from_feels_like():
    got = decide_mode(feels_like_c=35.4, precipitation_mm=0.0, pm25=10, slots=[])
    assert got["mode"] == "Hot"
    assert got["line"] == "Feels like 35.4°C, stay under cover"


def test_haze_from_pm25():
    got = decide_mode(feels_like_c=30.0, precipitation_mm=0.0, pm25=70, slots=[])
    assert got["mode"] == "Haze"
    assert got["line"] == "Haze PM2.5 70, go indoors"


def test_rain_now_from_precipitation():
    got = decide_mode(feels_like_c=31.0, precipitation_mm=0.5, pm25=30, slots=[])
    assert got["mode"] == "Rain"
    assert got["rainInMinutes"] == 0


def test_rain_from_15min_probability():
    got = decide_mode(feels_like_c=31.0, precipitation_mm=0.0, pm25=30,
                      slots=[slot(0), slot(15, pct=65)])
    assert got["mode"] == "Rain"
    assert got["rainInMinutes"] == 15
    assert got["line"] == "Rain in 15 min, leave now"


def test_rain_ignored_when_probability_below_threshold():
    got = decide_mode(feels_like_c=31.0, precipitation_mm=0.0, pm25=30,
                      slots=[slot(15, pct=59), slot(30, pct=55)])
    assert got["mode"] == "Clear"


def test_first_wet_slot_within_60min_wins():
    got = decide_mode(feels_like_c=31.0, precipitation_mm=0.0, pm25=30,
                      slots=[slot(0), slot(15), slot(30), slot(45), slot(60, pct=70),
                             slot(75, pct=90)])
    assert got["rainInMinutes"] == 60
    assert got["line"] == "Rain in 60 min, leave now"


def test_slots_beyond_60min_do_not_trigger_rain():
    got = decide_mode(feels_like_c=31.0, precipitation_mm=0.0, pm25=30,
                      slots=[slot(0), slot(75, pct=90)])
    assert got["mode"] == "Clear"


def test_boundary_values():
    # at or above the threshold triggers each mode
    assert decide_mode(feels_like_c=33, slots=[])["mode"] == "Hot"
    assert decide_mode(pm25=55, slots=[])["mode"] == "Haze"
    assert decide_mode(precipitation_mm=0.21, slots=[])["mode"] == "Rain"
    # current rain is strictly above 0.2 mm — exactly 0.2 is not rain
    assert decide_mode(precipitation_mm=0.2, slots=[])["mode"] == "Clear"


def test_rain_beats_haze_and_hot():
    got = decide_mode(feels_like_c=36.0, precipitation_mm=0.3, pm25=80, slots=[])
    assert got["mode"] == "Rain"


def test_haze_beats_hot():
    got = decide_mode(feels_like_c=36.0, precipitation_mm=0.0, pm25=80, slots=[])
    assert got["mode"] == "Haze"


def test_unknown_values_stay_clear():
    got = decide_mode(feels_like_c=None, precipitation_mm=None, pm25=None, slots=[])
    assert got == {"mode": "Clear", "rainInMinutes": None, "line": None}
