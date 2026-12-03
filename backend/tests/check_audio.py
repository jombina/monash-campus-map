from mutagen.mp3 import MP3
from pathlib import Path

audio_path = Path(__file__).parent / "sample.mp3"

try:
    audio = MP3(audio_path)

    print("Audio file is valid")
    print("Duration:", audio.info.length, "seconds")
    print("Sample rate:", audio.info.sample_rate, "Hz")
    print("Channels:", audio.info.channels)
    print("Bitrate:", audio.info.bitrate)

except Exception as error:
    print("Audio inspection failed:", error)