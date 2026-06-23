import asyncio
import os
import subprocess
import tempfile
from pathlib import Path

from music21 import converter
from pydub import AudioSegment

from config import settings
from models import SynthesisError


def _midi_to_wav(midi_path: str, wav_path: str, soundfont_path: str) -> None:
    cmd = [
        "fluidsynth",
        "-ni",
        "-a", "file",
        "-F", wav_path,
        "-r", "44100",
        "-g", "1.0",
        soundfont_path,
        midi_path,
    ]
    try:
        result = subprocess.run(cmd, capture_output=True, timeout=30)
    except FileNotFoundError as exc:
        raise SynthesisError(
            "fluidsynth executable not found. Install it with `brew install fluidsynth` or `apt install fluidsynth`."
        ) from exc
    except subprocess.TimeoutExpired as exc:
        raise SynthesisError("FluidSynth timed out after 30 seconds.") from exc

    if result.returncode != 0:
        stderr = result.stderr.decode("utf-8", errors="replace").strip()
        raise SynthesisError(f"FluidSynth error: {stderr or 'unknown error'}")


def _wav_to_mp3(wav_path: str, mp3_path: str) -> float:
    try:
        audio = AudioSegment.from_wav(wav_path)
    except Exception as exc:
        raise SynthesisError(f"Failed to read WAV file: {exc}") from exc

    max_duration_ms = settings.max_audio_duration_seconds * 1000
    if len(audio) > max_duration_ms:
        audio = audio[:max_duration_ms]

    try:
        audio.export(mp3_path, format="mp3", bitrate="192k")
    except Exception as exc:
        raise SynthesisError(
            f"Failed to encode MP3 (is ffmpeg installed?): {exc}"
        ) from exc
    return len(audio) / 1000.0


def _synthesize_sync(abc_notation: str, mp3_path: str) -> float:
    soundfont_path = os.path.abspath(settings.soundfont_path)
    if not os.path.isfile(soundfont_path):
        raise SynthesisError(
            f"Soundfont not found at {soundfont_path}. "
            "Download GeneralUser GS .sf2 and place it in soundfonts/."
        )

    try:
        score = converter.parse(abc_notation, format="abc")
    except Exception as exc:
        raise SynthesisError(f"music21 failed to parse ABC: {exc}") from exc

    with tempfile.TemporaryDirectory() as tmpdir:
        midi_path = os.path.join(tmpdir, "out.mid")
        wav_path = os.path.join(tmpdir, "out.wav")

        try:
            score.write("midi", fp=midi_path)
        except Exception as exc:
            raise SynthesisError(f"music21 failed to write MIDI: {exc}") from exc

        _midi_to_wav(midi_path, wav_path, soundfont_path)
        Path(mp3_path).parent.mkdir(parents=True, exist_ok=True)
        return _wav_to_mp3(wav_path, mp3_path)


async def synthesize(abc_notation: str, mp3_path: str) -> float:
    return await asyncio.to_thread(_synthesize_sync, abc_notation, mp3_path)
