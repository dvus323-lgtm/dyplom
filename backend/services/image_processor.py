import base64
import io
import re

from google import genai
from google.genai import types
from PIL import Image

from config import settings

_client = genai.Client(api_key=settings.gemini_api_key)

PROMPT = (
    "Look at this image and describe its emotional atmosphere and mood in 2-3 sentences. "
    "Focus on: colors, lighting, scene content, and the overall feeling it evokes. "
    "Be specific about the emotional tone — is it melancholic, joyful, tense, peaceful?"
)

MAX_DIMENSION = 1024
DEFAULT_MEDIA_TYPE = "image/jpeg"


def _normalize_image(image_base64: str) -> tuple[str, str]:
    raw = re.sub(r"^data:image/[^;]+;base64,", "", image_base64).strip()
    image_bytes = base64.b64decode(raw)
    with Image.open(io.BytesIO(image_bytes)) as img:
        if img.mode not in ("RGB", "L"):
            img = img.convert("RGB")
        if max(img.size) > MAX_DIMENSION:
            img.thumbnail((MAX_DIMENSION, MAX_DIMENSION))
        buffer = io.BytesIO()
        img.save(buffer, format="JPEG", quality=85)
        encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return encoded, DEFAULT_MEDIA_TYPE


async def describe(image_base64: str) -> str:
    data, media_type = _normalize_image(image_base64)
    image_bytes = base64.b64decode(data)

    response = await _client.aio.models.generate_content(
        model=settings.gemini_model,
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=media_type),
            PROMPT,
        ],
        config=types.GenerateContentConfig(max_output_tokens=512),
    )

    return (response.text or "").strip()
