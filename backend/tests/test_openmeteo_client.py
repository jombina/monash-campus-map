import requests

from app.clients import openmeteo

FORECAST = {
    "current": {"apparent_temperature": 33.0, "temperature_2m": 30.0,
                "relative_humidity_2m": 80, "precipitation": 0.0},
    "minutely_15": {"time": ["t0"], "precipitation": [0.0],
                    "precipitation_probability": [10]},
}


class _Resp:
    def __init__(self, status, body):
        self.status_code, self._body = status, body

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(f"{self.status_code}", response=self)

    def json(self):
        return self._body


def test_sends_named_user_agent(monkeypatch):
    seen = []

    def fake_get(url, params, headers, timeout):
        seen.append(headers)
        if "air-quality" in url:
            return _Resp(200, {"current": {"pm2_5": 20.0}})
        return _Resp(200, FORECAST)

    monkeypatch.setattr(openmeteo.requests, "get", fake_get)
    data = openmeteo.weather_now()
    assert data["pm25"] == 20.0
    assert all("python-requests" not in h["User-Agent"] for h in seen)


def test_forecast_retried_once_after_429(monkeypatch):
    calls = {"forecast": 0}

    def fake_get(url, params, headers, timeout):
        if "air-quality" in url:
            return _Resp(200, {"current": {"pm2_5": 20.0}})
        calls["forecast"] += 1
        return _Resp(429, {}) if calls["forecast"] == 1 else _Resp(200, FORECAST)

    monkeypatch.setattr(openmeteo.requests, "get", fake_get)
    assert openmeteo.weather_now()["feelsLikeC"] == 33.0
    assert calls["forecast"] == 2


def test_air_quality_failure_keeps_forecast(monkeypatch):
    def fake_get(url, params, headers, timeout):
        if "air-quality" in url:
            return _Resp(429, {})
        return _Resp(200, FORECAST)

    monkeypatch.setattr(openmeteo.requests, "get", fake_get)
    data = openmeteo.weather_now()
    assert data["pm25"] is None
    assert data["humidityPct"] == 80


def test_failure_reason_names_http_status():
    err = requests.HTTPError("x", response=_Resp(429, {}))
    assert openmeteo.failure_reason(err) == "http 429"
    assert openmeteo.failure_reason(requests.Timeout()) == "Timeout"
