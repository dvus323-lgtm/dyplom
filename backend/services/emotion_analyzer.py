import json
import re

from google import genai
from google.genai import types

from config import settings
from models import EmotionProfile, LLMParseError

_client = genai.Client(api_key=settings.gemini_api_key)

EMOTION_FALLBACKS: dict[str, dict] = {
    "joy": {"valence": 0.8, "arousal": 0.7, "tempo_bpm": 140, "key": "C major", "dynamics": "f", "instrument": "piano"},
    "sadness": {"valence": -0.7, "arousal": 0.2, "tempo_bpm": 60, "key": "A minor", "dynamics": "p", "instrument": "violin"},
    "anger": {"valence": -0.6, "arousal": 0.9, "tempo_bpm": 180, "key": "D minor", "dynamics": "ff", "instrument": "cello"},
    "fear": {"valence": -0.5, "arousal": 0.8, "tempo_bpm": 120, "key": "E minor", "dynamics": "mp", "instrument": "flute"},
    "surprise": {"valence": 0.3, "arousal": 0.9, "tempo_bpm": 160, "key": "G major", "dynamics": "mf", "instrument": "piano"},
    "disgust": {"valence": -0.8, "arousal": 0.4, "tempo_bpm": 70, "key": "B minor", "dynamics": "p", "instrument": "violin"},
    "calm": {"valence": 0.5, "arousal": 0.1, "tempo_bpm": 55, "key": "F major", "dynamics": "pp", "instrument": "flute"},
    "excitement": {"valence": 0.9, "arousal": 0.95, "tempo_bpm": 190, "key": "E major", "dynamics": "ff", "instrument": "piano"},
}

VALID_EMOTIONS = set(EMOTION_FALLBACKS.keys())
VALID_TIME_SIGS = {"4/4", "3/4", "6/8", "2/4"}
VALID_DYNAMICS = {"pp", "p", "mp", "mf", "f", "ff"}
VALID_INSTRUMENTS = {"piano", "violin", "flute", "guitar", "cello"}

SYSTEM_PROMPT = """You are a music psychologist and composer. Analyze the emotional content of the user's input and return ONLY a valid JSON object with NO additional text, markdown, or explanation.

Required JSON structure:
{
  "emotion_label": string (one of: joy, sadness, anger, fear, surprise, disgust, calm, excitement),
  "valence": float between -1.0 and 1.0,
  "arousal": float between 0.0 and 1.0,
  "description": string (1-2 sentences explaining the detected emotion in Ukrainian),
  "tempo_bpm": integer between 40 and 200,
  "key": string (e.g. "C major", "A minor", "D minor"),
  "time_signature": string (one of: "4/4", "3/4", "6/8", "2/4"),
  "dynamics": string (one of: "pp", "p", "mp", "mf", "f", "ff"),
  "instrument": string (one of: "piano", "violin", "flute", "guitar", "cello"),
  "mood_tags": array of 3-5 strings describing the musical mood
}

Valence-Arousal reference:
- High valence + high arousal = excitement/joy
- High valence + low arousal = calm/peaceful
- Low valence + high arousal = anger/fear
- Low valence + low arousal = sadness/depression"""


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if not match:
            raise
        return json.loads(match.group(0))


def _clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))


def _validate_and_normalize(data: dict, hint: str | None) -> EmotionProfile:
    label = str(data.get("emotion_label", "")).lower().strip()
    if label not in VALID_EMOTIONS:
        label = hint.lower().strip() if hint and hint.lower().strip() in VALID_EMOTIONS else "calm"

    fb = EMOTION_FALLBACKS[label]
    time_sig = data.get("time_signature", "4/4")
    if time_sig not in VALID_TIME_SIGS:
        time_sig = "4/4"
    dynamics = data.get("dynamics", fb["dynamics"])
    if dynamics not in VALID_DYNAMICS:
        dynamics = fb["dynamics"]
    instrument = data.get("instrument", fb["instrument"])
    if instrument not in VALID_INSTRUMENTS:
        instrument = fb["instrument"]

    tags = data.get("mood_tags") or []
    if not isinstance(tags, list):
        tags = [str(tags)]
    tags = [str(t) for t in tags][:5] or [label]

    return EmotionProfile(
        emotion_label=label,
        valence=_clamp(float(data.get("valence", fb["valence"])), -1.0, 1.0),
        arousal=_clamp(float(data.get("arousal", fb["arousal"])), 0.0, 1.0),
        description=str(data.get("description", "")) or f"Detected emotion: {label}",
        tempo_bpm=int(_clamp(int(data.get("tempo_bpm", fb["tempo_bpm"])), 40, 200)),
        key=str(data.get("key", fb["key"])),
        time_signature=time_sig,
        dynamics=dynamics,
        instrument=instrument,
        mood_tags=tags,
    )


def _fallback_profile(text: str | None, hint: str | None) -> EmotionProfile:
    haystack = " ".join(filter(None, [text, hint])).lower()
    label = next((e for e in VALID_EMOTIONS if e in haystack), None) or (
        hint.lower().strip() if hint and hint.lower().strip() in VALID_EMOTIONS else "calm"
    )
    fb = EMOTION_FALLBACKS[label]
    return EmotionProfile(
        emotion_label=label,
        valence=fb["valence"],
        arousal=fb["arousal"],
        description=f"Виявлена емоція: {label} (резервне визначення).",
        tempo_bpm=fb["tempo_bpm"],
        key=fb["key"],
        time_signature="4/4",
        dynamics=fb["dynamics"],
        instrument=fb["instrument"],
        mood_tags=[label],
    )


async def analyze(text: str | None, emotion_hint: str | None = None) -> EmotionProfile:
    user_content = text or emotion_hint or ""
    if emotion_hint and text:
        user_content = f"User-selected emotion hint: {emotion_hint}\n\nUser text: {text}"

    last_error: Exception | None = None
    for attempt in range(2):
        try:
            response = await _client.aio.models.generate_content(
                model=settings.gemini_model,
                contents=user_content,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    max_output_tokens=1024,
                ),
            )
            text_block = response.text or ""
            data = _extract_json(text_block)
            return _validate_and_normalize(data, emotion_hint)
        except (json.JSONDecodeError, ValueError, KeyError) as exc:
            last_error = exc
            continue

    if last_error is not None:
        try:
            return _fallback_profile(text, emotion_hint)
        except Exception as fallback_exc:
            raise LLMParseError(f"Could not parse emotion analysis: {last_error}") from fallback_exc

    return _fallback_profile(text, emotion_hint)
