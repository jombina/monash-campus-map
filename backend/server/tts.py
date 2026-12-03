"""Text-to-Speech (TTS) via the ILMU API.

OpenAI-compatible endpoint: POST https://api.ilmu.ai/v1/audio/speech
Set the ILMU_API_KEY environment variable before running.
"""

import os
import sys
import requests
from dotenv import load_dotenv

load_dotenv()

API_URL = "https://api.ilmu.ai/v1/audio/speech"
MODEL = "ilmu-tts-v2.1"


def synthesize(
    text,
    voice="voice_1",
    language="auto",
    speed=1.0,
    response_format="mp3",
    sample_rate=None,
    seed=None,
    out_path="output",
):
    """Synthesize speech and write the audio bytes to out_path.<format>."""
    api_key = os.environ.get("ILMU_API_KEY")
    if not api_key:
        raise RuntimeError("Set the ILMU_API_KEY environment variable.")

    payload = {
        "model": MODEL,
        "input": text,
        "voice": voice,
        "language": language,
        "speed": speed,
        "response_format": response_format,
    }
    if sample_rate:
        payload["sample_rate"] = sample_rate
    if seed is not None:
        payload["seed"] = seed

    resp = requests.post(
        API_URL,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=120,
    )
    resp.raise_for_status()

    path = f"{out_path}.{response_format}"
    with open(path, "wb") as f:
        f.write(resp.content)
    return path


if __name__ == "__main__":
    text = (
        "Hello! This is a test of the ILMU text-to-speech API."
        if len(sys.argv) < 2
        else " ".join(sys.argv[1:])
    )
    path = synthesize(text)
    print(f"Audio written to {path}")
