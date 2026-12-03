
import os
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

API_URL = "https://api.ilmu.ai/v1/audio/transcriptions"
MODEL = "ilmu-asr-v4.2"

def test_asr():
    api_key = os.getenv("ILMU_API_KEY")

    if not api_key:
        print("ERROR: API key not found.")
        return

    # sample.wav is stored in the jombina project root
    project_root = Path(__file__).parent.parent
    audio_path = project_root / "sample.wav"

    if not audio_path.exists():
        print("ERROR: Audio file not found:", audio_path)
        return

    print("Audio file:", audio_path)
    print("File size:", audio_path.stat().st_size, "bytes")
    print("Testing ASR...")

    try:
        with open(audio_path, "rb") as audio:
            response = requests.post(
                API_URL,
                headers={
                    "Authorization": f"Bearer {api_key}"
                },
                files={
                    "file": (
                        audio_path.name,
                        audio,
                        "audio/wav"
                    )
                },
                data={
                    "model": MODEL
                },
                timeout=180
            )

        print("Status:", response.status_code)
        print("Response:", response.text)
        print("Request ID:", response.headers.get("x-request-id"))

        response.raise_for_status()

        result = response.json()

        print("\nASR SUCCESSFUL!")
        print("Transcription:", result.get("text"))

    except requests.exceptions.RequestException as error:
        print("\nASR REQUEST FAILED:", error)


if __name__ == "__main__":
    test_asr()
