"""ILMU chat-completions call (text extraction, clarification merge)."""

import json
import re
import time

import openai

from app import config

_client = None


def _get_client():
    global _client
    if _client is None:
        if not config.has_api_key():
            raise RuntimeError("ILMU_API_KEY not configured")
        _client = openai.OpenAI(api_key=config.API_KEY, base_url=config.BASE_URL)
    return _client


def chat(prompt: str, max_tokens: int = 2000, trace: list | None = None,
         step: str = "chat") -> str:
    """Run a text prompt through the chat model, return the raw reply."""
    t0 = time.time()
    r = _get_client().chat.completions.create(
        model=config.CHAT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=max_tokens,
        timeout=config.CHAT_TIMEOUT_S,
    )
    raw = r.choices[0].message.content
    if trace is not None:
        trace.append({"step": step, "model": config.CHAT_MODEL,
                      "ms": round((time.time() - t0) * 1000),
                      "output_preview": raw[:400]})
    return raw


def chat_vision(prompt: str, image_b64: str, max_tokens: int = 2000,
                trace: list | None = None, step: str = "vision") -> str:
    """Run a prompt + base64 JPEG through the vision model, return raw reply."""
    t0 = time.time()
    messages = [{
        "role": "user",
        "content": [
            {"type": "text", "text": prompt},
            {"type": "image_url",
             "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"}},
        ],
    }]
    r = _get_client().chat.completions.create(
        model=config.VISION_MODEL, messages=messages,
        max_tokens=max_tokens, timeout=config.CHAT_TIMEOUT_S)
    raw = r.choices[0].message.content
    if trace is not None:
        trace.append({"step": step, "model": config.VISION_MODEL,
                      "ms": round((time.time() - t0) * 1000),
                      "output_preview": raw[:400]})
    return raw


def extract_json_array(raw: str) -> list:
    """Robust JSON array extraction from a model reply."""
    m = re.search(r"\[.*\]", raw, re.S)
    if not m:
        return []
    try:
        arr = json.loads(m.group(0))
    except json.JSONDecodeError:
        return []
    return [a for a in arr if isinstance(a, dict)]


def extract_json_object(raw: str) -> dict | None:
    """Robust JSON object extraction from a model reply."""
    m = re.search(r"\{.*\}", raw, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        return None
