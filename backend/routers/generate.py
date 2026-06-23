from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from config import settings
from database import get_db
from models import (
    ABCValidationError,
    EmotionProfile,
    Generation,
    GenerateRequest,
    GenerateResponse,
    LLMParseError,
    SynthesisError,
)
from services import audio_synthesizer, emotion_analyzer, image_processor, music_composer

router = APIRouter()

HISTORY_LIMIT = 20


def _to_response(g: Generation) -> GenerateResponse:
    profile = EmotionProfile(
        emotion_label=g.emotion_label,
        valence=g.valence,
        arousal=g.arousal,
        description=g.description,
        tempo_bpm=g.tempo_bpm,
        key=g.key,
        time_signature=g.time_signature,
        dynamics=g.dynamics,
        instrument=g.instrument,
        mood_tags=[t for t in g.mood_tags_csv.split("|") if t],
    )
    return GenerateResponse(
        id=g.id,
        emotion_profile=profile,
        abc_notation=g.abc_notation,
        audio_url=f"/audio/{g.audio_filename}",
        duration_seconds=g.duration_seconds,
        created_at=g.created_at,
    )


@router.post("/api/generate", response_model=GenerateResponse)
async def generate(request: GenerateRequest, db: Session = Depends(get_db)) -> GenerateResponse:
    generation_id = str(uuid4())

    try:
        analyzer_input = request.text or ""
        if request.image_base64:
            analyzer_input = await image_processor.describe(request.image_base64)

        emotion_profile = await emotion_analyzer.analyze(
            text=analyzer_input or request.emotion,
            emotion_hint=request.emotion,
        )

        abc_notation = await music_composer.compose(emotion_profile)

        mp3_filename = f"{generation_id}.mp3"
        mp3_path = Path(settings.audio_output_dir) / mp3_filename
        duration = await audio_synthesizer.synthesize(abc_notation, str(mp3_path))

        generation = Generation(
            id=generation_id,
            input_text=request.text,
            input_emotion=request.emotion,
            emotion_label=emotion_profile.emotion_label,
            valence=emotion_profile.valence,
            arousal=emotion_profile.arousal,
            description=emotion_profile.description,
            tempo_bpm=emotion_profile.tempo_bpm,
            key=emotion_profile.key,
            time_signature=emotion_profile.time_signature,
            dynamics=emotion_profile.dynamics,
            instrument=emotion_profile.instrument,
            mood_tags_csv="|".join(emotion_profile.mood_tags),
            abc_notation=abc_notation,
            audio_filename=mp3_filename,
            duration_seconds=duration,
        )
        db.add(generation)
        db.commit()
        db.refresh(generation)
        return _to_response(generation)

    except LLMParseError as exc:
        raise HTTPException(
            status_code=422,
            detail={"error": "LLMParseError", "detail": str(exc)},
        ) from exc
    except ABCValidationError as exc:
        raise HTTPException(
            status_code=500,
            detail={"error": "ABCValidationError", "detail": str(exc), "abc": exc.abc},
        ) from exc
    except SynthesisError as exc:
        raise HTTPException(
            status_code=500,
            detail={"error": "SynthesisError", "detail": str(exc)},
        ) from exc


@router.get("/api/history", response_model=list[GenerateResponse])
def history(db: Session = Depends(get_db)) -> list[GenerateResponse]:
    statement = select(Generation).order_by(Generation.created_at.desc()).limit(HISTORY_LIMIT)
    return [_to_response(g) for g in db.exec(statement).all()]


@router.delete("/api/history/{generation_id}", status_code=204)
def delete_generation(generation_id: str, db: Session = Depends(get_db)) -> None:
    generation = db.get(Generation, generation_id)
    if generation is None:
        raise HTTPException(
            status_code=404,
            detail={"error": "NotFound", "detail": f"Generation {generation_id} not found."},
        )

    audio_path = Path(settings.audio_output_dir) / generation.audio_filename
    audio_path.unlink(missing_ok=True)

    db.delete(generation)
    db.commit()
