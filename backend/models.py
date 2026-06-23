from datetime import datetime, timezone
from uuid import uuid4

from pydantic import BaseModel, model_validator
from sqlmodel import Field, SQLModel


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class EmotionProfile(BaseModel):
    emotion_label: str
    valence: float
    arousal: float
    description: str
    tempo_bpm: int
    key: str
    time_signature: str
    dynamics: str
    instrument: str
    mood_tags: list[str]


class GenerateRequest(BaseModel):
    text: str | None = None
    emotion: str | None = None
    image_base64: str | None = None

    @model_validator(mode="after")
    def at_least_one_input(self):
        if not any([self.text, self.emotion, self.image_base64]):
            raise ValueError("Provide at least one of: text, emotion, image_base64")
        return self


class GenerateResponse(BaseModel):
    id: str
    emotion_profile: EmotionProfile
    abc_notation: str
    audio_url: str
    duration_seconds: float
    created_at: datetime


class Generation(SQLModel, table=True):
    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    input_text: str | None = None
    input_emotion: str | None = None
    emotion_label: str
    valence: float
    arousal: float
    description: str
    tempo_bpm: int
    key: str
    time_signature: str
    dynamics: str
    instrument: str
    mood_tags_csv: str
    abc_notation: str
    audio_filename: str
    duration_seconds: float
    created_at: datetime = Field(default_factory=_utcnow)


class LLMParseError(Exception):
    """LLM returned unparseable response after retries."""


class SynthesisError(Exception):
    """FluidSynth or audio pipeline failed to generate audio."""


class ABCValidationError(Exception):
    """ABC notation failed music21 validation after retries."""

    def __init__(self, message: str, abc: str | None = None):
        super().__init__(message)
        self.abc = abc
