"""Send ILMU calls with the first API key, and the second when it is spent."""

import openai
import requests

from app import config

# Statuses that mean this key is out of credit, revoked or rate limited.
SPENT_STATUS = {401, 402, 403, 429}

_clients: dict[str, openai.OpenAI] = {}


def _keys() -> list[str]:
    keys = config.api_keys()
    if not keys:
        raise RuntimeError("ILMU_API_KEY not configured")
    return keys


def post(url: str, headers: dict | None = None, **kw) -> requests.Response:
    keys = _keys()
    for i, key in enumerate(keys):
        resp = requests.post(
            url, headers={**(headers or {}), "Authorization": f"Bearer {key}"},
            **kw)
        if resp.status_code not in SPENT_STATUS or i == len(keys) - 1:
            return resp
    return resp


def _client(key: str) -> openai.OpenAI:
    if key not in _clients:
        _clients[key] = openai.OpenAI(api_key=key, base_url=config.BASE_URL)
    return _clients[key]


def chat_create(**kw):
    keys = _keys()
    for i, key in enumerate(keys):
        try:
            return _client(key).chat.completions.create(**kw)
        except openai.APIStatusError as e:
            if e.status_code not in SPENT_STATUS or i == len(keys) - 1:
                raise
