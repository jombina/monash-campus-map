"""Tests for GET /weather/now (Open-Meteo mocked, MET fallback, no network)."""

import pytest

from app.routes import weather as weather_route


def _om_snapshot(feels=31.0, mm=0.0, pm25=20.0, slots=None):
    return {
        "feelsLikeC": feels,
        "tempC": 30.0,
        "humidityPct": 70,
        "precipitationMm": mm,
        "pm25": pm25,
        "slots": slots if slots is not None else [
            {"minute": 0, "precipitationMm": 0.0, "probabilityPct": 10},
            {"minute": 15, "precipitationMm": 0.0, "probabilityPct": 10},
        ],
    }


@pytest.fixture
def fresh_cache(monkeypatch):
    """Reset the route's 10-min cache around each test."""
    monkeypatch.setattr(weather_route, "_cache", {"at": 0.0, "payload": None})


def test_openmeteo_success(client, fresh_cache, monkeypatch):
    monkeypatch.setattr(
        weather_route.openmeteo, "weather_now",
        lambda: _om_snapshot(feels=35.0, pm25=30.0))
    r = client.get("/weather/now")
    assert r.status_code == 200
    body = r.json()
    assert body["mode"] == "Hot"
    assert body["feelsLike"] == 35.0
    assert body["humidity"] == 70
    assert body["pm25"] == 30.0
    assert body["source"] == "open-meteo"
    assert body["updatedAt"]
    assert body["line"] == "Feels like 35°C, stay under cover"


def test_openmeteo_rain_from_slot(client, fresh_cache, monkeypatch):
    monkeypatch.setattr(
        weather_route.openmeteo, "weather_now",
        lambda: _om_snapshot(slots=[
            {"minute": 0, "precipitationMm": 0.0, "probabilityPct": 5},
            {"minute": 15, "precipitationMm": 0.6, "probabilityPct": 70},
        ]))
    body = client.get("/weather/now").json()
    assert body["mode"] == "Rain"
    assert body["rainInMinutes"] == 15


def test_openmeteo_failure_falls_back_to_met(client, fresh_cache, monkeypatch):
    def boom():
        raise RuntimeError("open-meteo down")

    monkeypatch.setattr(weather_route.openmeteo, "weather_now", boom)
    monkeypatch.setattr(
        weather_route.metmalaysia, "current_forecast",
        lambda: {"condition": "rain", "location": "Subang Jaya"})
    r = client.get("/weather/now")
    assert r.status_code == 200
    body = r.json()
    assert body["mode"] == "Rain"
    assert body["source"] == "metmalaysia"
    assert body["line"]
    assert body["feelsLike"] is None
    assert body["reason"] == "RuntimeError"


def test_both_fail_still_200_with_valid_mode(client, fresh_cache, monkeypatch):
    def boom():
        raise RuntimeError("down")

    monkeypatch.setattr(weather_route.openmeteo, "weather_now", boom)
    monkeypatch.setattr(weather_route.metmalaysia, "current_forecast", boom)
    r = client.get("/weather/now")
    assert r.status_code == 200
    body = r.json()
    assert body["mode"] == "Clear"
    assert body["source"] == "metmalaysia"


def test_cache_serves_within_ttl(client, fresh_cache, monkeypatch):
    calls = []

    def fake():
        calls.append(1)
        return _om_snapshot()

    monkeypatch.setattr(weather_route.openmeteo, "weather_now", fake)
    first = client.get("/weather/now").json()
    second = client.get("/weather/now").json()
    assert len(calls) == 1
    assert second == first


def test_fallback_cached_briefly(client, fresh_cache, monkeypatch):
    def boom():
        raise RuntimeError("timeout")
    monkeypatch.setattr(weather_route.openmeteo, "weather_now", boom)
    monkeypatch.setattr(weather_route.metmalaysia, "current_forecast",
                        lambda: {"condition": "clear"})
    clock = [1000.0]
    monkeypatch.setattr(weather_route.time, "time", lambda: clock[0])
    assert client.get("/weather/now").json()["source"] == "metmalaysia"

    monkeypatch.setattr(weather_route.openmeteo, "weather_now",
                        lambda: _om_snapshot())
    clock[0] += 30
    assert client.get("/weather/now").json()["source"] == "metmalaysia"
    clock[0] += weather_route.FALLBACK_TTL_S
    assert client.get("/weather/now").json()["source"] == "open-meteo"
