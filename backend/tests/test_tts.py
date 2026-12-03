import os
import requests
from dotenv import load_dotenv

load_dotenv()

API_URL = "https://api.ilmu.ai/v1/audio/speech"
MODEL = "ilmu-tts-v2.1"

def test_tts():
    api_key = os.getenv("ILMU_API_KEY")

    if not api_key:
        print("Error: API key not found.")
        return

    text = (
        "You have 35 minutes before your next class. "
        "You can visit the cafeteria for halal food "
        "before heading to your classroom."
    )

    print("Testing TTS...")

    try:
        response = requests.post(
            API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            json={
                "model": MODEL,
                "input": text,
                "voice": "voice_1",
                "language": "auto",
                "speed": 1.0,
                "response_format": "mp3"
            },
            timeout=120
        )

        response.raise_for_status()

        output_path = "test_output.mp3"

        with open(output_path, "wb") as audio:
            audio.write(response.content)

        print("\nTTS successful!")
        print("Audio saved to:", output_path)
        print("File size:", len(response.content), "bytes")

    except requests.exceptions.RequestException as e:
        print("TTS failed:", e)


if __name__ == "__main__":
    test_tts()