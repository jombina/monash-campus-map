
from pydub import AudioSegment
from pathlib import Path

audio = AudioSegment.from_mp3("tests/sample.mp3")

audio = (
    audio
    .set_frame_rate(16000)
    .set_channels(1)
    .set_sample_width(2)
)

output = folder / "sample_16k.wav"
audio.export(output, format="wav")

print("Converted successfully!")
print("Output:", output)
print("Duration:", len(audio) / 1000, "seconds")
print("Sample rate:", audio.frame_rate)
print("Channels:", audio.channels)
print("Bit depth:", audio.sample_width * 8)
