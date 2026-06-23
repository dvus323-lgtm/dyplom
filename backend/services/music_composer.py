import re

from google import genai
from google.genai import types
from music21 import converter, exceptions21

from config import settings
from models import ABCValidationError, EmotionProfile

_client = genai.Client(api_key=settings.gemini_api_key)

SYSTEM_PROMPT = """You are a music composer. Generate ABC notation for a melody based on the given musical parameters.
Return ONLY the raw ABC notation text. No explanation, no markdown code blocks, no additional text.
The melody must be valid ABC notation that can be parsed by music21.
Follow these strict rules:
- Start with X:1 on the first line
- Include all required headers: T, M, L, Q, K
- Write 8-12 bars of melody
- Use only standard ABC notation characters
- End with a final barline |]
- Do NOT use chord symbols, guitar chords, or decorations (!, +, etc.)
- Use only notes C D E F G A B c d e f g a b and rests z"""


def _build_user_prompt(profile: EmotionProfile) -> str:
    return (
        "Compose a melody with these parameters:\n"
        f"- Emotion: {profile.emotion_label} ({profile.description})\n"
        f"- Key: {profile.key}\n"
        f"- Time signature: {profile.time_signature}\n"
        f"- Tempo: {profile.tempo_bpm} BPM\n"
        f"- Dynamics feel: {profile.dynamics}\n"
        f"- Mood: {', '.join(profile.mood_tags)}\n"
        f"- Style: appropriate for {profile.instrument}\n"
        "- Length: 8-12 bars\n\n"
        f"The melody should clearly reflect the emotional character: "
        f"valence={profile.valence:.2f}, arousal={profile.arousal:.2f}"
    )


def _strip_fences(text: str) -> str:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:abc)?\s*\n?", "", text)
        text = re.sub(r"\n?```\s*$", "", text)
    return text.strip()


def validate_abc(abc_string: str) -> bool:
    try:
        score = converter.parse(abc_string, format="abc")
    except (exceptions21.Music21Exception, Exception):
        return False
    if score is None:
        return False
    try:
        notes = score.flatten().notes
    except Exception:
        try:
            notes = score.flat.notes
        except Exception:
            return False
    return len(notes) > 0


async def compose(profile: EmotionProfile) -> str:
    user_prompt = _build_user_prompt(profile)
    contents: list[types.Content] = [
        types.Content(role="user", parts=[types.Part(text=user_prompt)])
    ]

    last_abc: str | None = None
    for attempt in range(3):
        response = await _client.aio.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                max_output_tokens=2048,
            ),
        )

        raw_text = response.text or ""
        abc = _strip_fences(raw_text)
        last_abc = abc

        if validate_abc(abc):
            return abc

        contents = [
            types.Content(role="user", parts=[types.Part(text=user_prompt)]),
            types.Content(role="model", parts=[types.Part(text=raw_text)]),
            types.Content(
                role="user",
                parts=[types.Part(text="The previous response was invalid ABC notation. Fix and return ONLY valid ABC.")],
            ),
        ]

    raise ABCValidationError("ABC notation failed validation after 3 attempts.", abc=last_abc)
