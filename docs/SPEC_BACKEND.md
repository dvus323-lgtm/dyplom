# Backend Specification — MoodMelody

## 1. config.py

Load all settings from environment variables using `pydantic-settings`:

```python
class Settings(BaseSettings):
    anthropic_api_key: str
    soundfont_path: str = "../soundfonts/GeneralUser.sf2"
    audio_output_dir: str = "../audio"
    database_url: str = "sqlite:///./moodmelody.db"
    max_audio_duration_seconds: int = 30
    cors_origins: list[str] = ["http://localhost:5173"]

    model_config = SettingsConfigDict(env_file=".env")
```

Create a singleton `settings = Settings()` instance and import it everywhere.

---

## 2. models.py

### Pydantic models (request/response)

```python
class GenerateRequest(BaseModel):
    text: str | None = None          # "I feel melancholic today"
    emotion: str | None = None       # "joy" | "sadness" | "anger" | "fear" | "surprise" | "disgust"
    image_base64: str | None = None  # base64 encoded image

    @model_validator(mode="after")
    def at_least_one_input(self):
        if not any([self.text, self.emotion, self.image_base64]):
            raise ValueError("Provide at least one of: text, emotion, image_base64")
        return self

class GenerateResponse(BaseModel):
    id: str                    # UUID of this generation
    emotion_profile: EmotionProfile
    abc_notation: str
    audio_url: str             # e.g. "/audio/abc123.mp3"
    duration_seconds: float
    created_at: datetime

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
```

### SQLModel table (database history)

```python
class Generation(SQLModel, table=True):
    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    input_text: str | None = None
    input_emotion: str | None = None
    emotion_label: str
    valence: float
    arousal: float
    tempo_bpm: int
    key: str
    instrument: str
    abc_notation: str
    audio_filename: str
    duration_seconds: float
    created_at: datetime = Field(default_factory=datetime.utcnow)
```

---

## 3. services/emotion_analyzer.py

### Purpose
Takes user input (text, emotion label, or image description) and returns a fully populated
`EmotionProfile` with musical parameters.

### Emotion → Musical Parameters Mapping Table
Use this as fallback / validation reference:

| Emotion   | Valence | Arousal | Tempo  | Key          | Dynamics | Instrument |
|-----------|---------|---------|--------|--------------|----------|------------|
| joy       | +0.8    | 0.7     | 140    | C major      | f        | piano      |
| sadness   | -0.7    | 0.2     | 60     | A minor      | p        | violin     |
| anger     | -0.6    | 0.9     | 180    | D minor      | ff       | cello      |
| fear      | -0.5    | 0.8     | 120    | E minor      | mp       | flute      |
| surprise  | +0.3    | 0.9     | 160    | G major      | mf       | piano      |
| disgust   | -0.8    | 0.4     | 70     | B minor      | p        | violin     |
| calm      | +0.5    | 0.1     | 55     | F major      | pp       | flute      |
| excitement| +0.9    | 0.95    | 190    | E major      | ff       | piano      |

### LLM Prompt (emotion analysis)

Send to Claude with `response_format` requesting JSON only.
The system prompt:

```
You are a music psychologist and composer. Analyze the emotional content of the user's input
and return ONLY a valid JSON object with NO additional text, markdown, or explanation.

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
- Low valence + low arousal = sadness/depression
```

### Implementation Notes
- If `emotion` field is provided directly (user picked from dropdown), still run LLM to fill
  musical parameters — do not skip the API call
- If `image_base64` is provided, first use `image_processor.py` to get a text description,
  then pass that description to this analyzer
- Parse response with `json.loads()` wrapped in try/except — if parsing fails, use
  the mapping table above as fallback based on the closest emotion keyword found in text
- Validate all numeric fields are within range after parsing

---

## 4. services/image_processor.py

### Purpose
Convert a base64 image to a text description of its visual mood and content.

### Implementation

Use Claude's vision capability — send the image as base64 with this user prompt:

```
Look at this image and describe its emotional atmosphere and mood in 2-3 sentences.
Focus on: colors, lighting, scene content, and the overall feeling it evokes.
Be specific about the emotional tone — is it melancholic, joyful, tense, peaceful?
```

Return the text description as a plain string.
Pass this string to `EmotionAnalyzer` as if it were user-provided text.

---

## 5. services/music_composer.py

### Purpose
Takes an `EmotionProfile` and generates valid ABC notation for a ~20-30 second melody.

### ABC Notation Primer (for LLM prompt context)

ABC notation example (happy melody in C major, 4/4, 120 BPM):
```
X:1
T:Generated Melody
M:4/4
L:1/8
Q:1/4=120
K:Cmaj
|: G2 AB c2 BA | G4 E4 | F2 GA B2 AG | F6 z2 |
   c2 de f2 ed | c4 A4 | G2 AB c2 d2 | e8 :|
```

Rules:
- `X:1` — index, always 1
- `T:` — title
- `M:` — meter (time signature)
- `L:1/8` — default note length (always use 1/8)
- `Q:` — tempo, format is `1/4=BPM`
- `K:` — key (Cmaj, Amin, Dmin, etc.)
- Notes: C D E F G A B (uppercase = octave 4, lowercase = octave 5)
- `z` = rest, number after = duration multiplier
- `|` = barline, `|:` and `:|` = repeat section
- Melody should be 8-16 bars long

### LLM Prompt (ABC generation)

System prompt:
```
You are a music composer. Generate ABC notation for a melody based on the given musical parameters.
Return ONLY the raw ABC notation text. No explanation, no markdown code blocks, no additional text.
The melody must be valid ABC notation that can be parsed by music21.
Follow these strict rules:
- Start with X:1 on the first line
- Include all required headers: T, M, L, Q, K
- Write 8-12 bars of melody
- Use only standard ABC notation characters
- End with a final barline |]
- Do NOT use chord symbols, guitar chords, or decorations (!, +, etc.)
- Use only notes C D E F G A B c d e f g a b and rests z
```

User prompt (fill from EmotionProfile):
```
Compose a melody with these parameters:
- Emotion: {emotion_label} ({description})
- Key: {key}
- Time signature: {time_signature}
- Tempo: {tempo_bpm} BPM
- Dynamics feel: {dynamics}
- Mood: {mood_tags joined with ', '}
- Style: appropriate for {instrument}
- Length: 8-12 bars

The melody should clearly reflect the emotional character: valence={valence:.2f}, arousal={arousal:.2f}
```

### Validation with music21

After receiving ABC from LLM:
```python
from music21 import converter, exceptions21

def validate_abc(abc_string: str) -> bool:
    try:
        score = converter.parse(abc_string, format='abc')
        return score is not None and len(score.flat.notes) > 0
    except exceptions21.Music21Exception:
        return False
```

If validation fails, retry LLM call up to 2 times with additional instruction:
`"The previous response was invalid ABC notation. Fix and return ONLY valid ABC."`

---

## 6. services/audio_synthesizer.py

### Purpose
Convert ABC notation string to an MP3 file using FluidSynth.

### Pipeline

```
ABC string
    → music21.converter.parse()
music21 Score object
    → score.write('midi', fp=temp_midi_path)
MIDI file
    → FluidSynth (subprocess call)
WAV file
    → pydub AudioSegment
MP3 file (saved to audio_output_dir)
```

### FluidSynth subprocess call

```python
import subprocess

def midi_to_wav(midi_path: str, wav_path: str, soundfont_path: str) -> None:
    cmd = [
        "fluidsynth",
        "-ni",                          # no interactive mode
        soundfont_path,
        midi_path,
        "-F", wav_path,                 # output file
        "-r", "44100",                  # sample rate
        "-g", "1.0",                    # gain
    ]
    result = subprocess.run(cmd, capture_output=True, timeout=30)
    if result.returncode != 0:
        raise RuntimeError(f"FluidSynth error: {result.stderr.decode()}")
```

### MP3 conversion with pydub

```python
from pydub import AudioSegment

def wav_to_mp3(wav_path: str, mp3_path: str) -> float:
    audio = AudioSegment.from_wav(wav_path)
    audio.export(mp3_path, format="mp3", bitrate="192k")
    return len(audio) / 1000.0  # duration in seconds
```

### Cleanup
After synthesis, delete temp MIDI and WAV files. Keep only the final MP3.
MP3 filename: `{generation_id}.mp3` stored in `settings.audio_output_dir`.

---

## 7. routers/generate.py

### Endpoints

#### POST /api/generate
Main generation endpoint. Full async pipeline.

```python
@router.post("/api/generate", response_model=GenerateResponse)
async def generate(request: GenerateRequest, db: Session = Depends(get_db)):
    generation_id = str(uuid4())

    # Step 1: Image to text (if image provided)
    input_text = request.text or ""
    if request.image_base64:
        image_description = await image_processor.describe(request.image_base64)
        input_text = image_description

    # Step 2: Analyze emotion
    emotion_profile = await emotion_analyzer.analyze(
        text=input_text or request.emotion,
        emotion_hint=request.emotion
    )

    # Step 3: Generate ABC notation
    abc_notation = await music_composer.compose(emotion_profile)

    # Step 4: Synthesize audio
    mp3_filename = f"{generation_id}.mp3"
    mp3_path = Path(settings.audio_output_dir) / mp3_filename
    duration = await audio_synthesizer.synthesize(abc_notation, str(mp3_path))

    # Step 5: Save to DB
    generation = Generation(
        id=generation_id,
        input_text=request.text,
        input_emotion=request.emotion,
        **emotion_profile.model_dump(),
        abc_notation=abc_notation,
        audio_filename=mp3_filename,
        duration_seconds=duration,
    )
    db.add(generation)
    db.commit()

    return GenerateResponse(
        id=generation_id,
        emotion_profile=emotion_profile,
        abc_notation=abc_notation,
        audio_url=f"/audio/{mp3_filename}",
        duration_seconds=duration,
        created_at=generation.created_at,
    )
```

#### GET /api/history
Returns last 20 generations from DB, ordered by `created_at DESC`.
Response: `list[GenerateResponse]`

#### GET /audio/{filename}
Serve static MP3 files. Mount the audio directory as StaticFiles in `main.py`.

#### DELETE /api/history/{id}
Delete a generation record and its audio file from disk.

---

## 8. main.py

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create DB tables and audio directory on startup
    create_db_and_tables()
    Path(settings.audio_output_dir).mkdir(parents=True, exist_ok=True)
    yield

app = FastAPI(title="MoodMelody API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/audio", StaticFiles(directory=settings.audio_output_dir), name="audio")
app.include_router(generate_router)
```

---

## 9. requirements.txt

```
fastapi>=0.111.0
uvicorn[standard]>=0.29.0
pydantic>=2.7.0
pydantic-settings>=2.2.0
sqlmodel>=0.0.18
anthropic>=0.25.0
music21>=9.1.0
pydub>=0.25.1
Pillow>=10.3.0
python-multipart>=0.0.9
```

System dependencies (install separately):
- `fluidsynth` — `apt install fluidsynth` or `brew install fluidsynth`
- `ffmpeg` — required by pydub for MP3 encoding

Soundfont download:
- GeneralUser GS: https://schristiancollins.com/generaluser.php
- Place `.sf2` file in `soundfonts/` directory

---

## 10. Error Handling

All service functions should raise these custom exceptions:

```python
class LLMParseError(Exception):
    """LLM returned unparseable response after retries"""

class SynthesisError(Exception):
    """FluidSynth failed to generate audio"""

class ABCValidationError(Exception):
    """ABC notation failed music21 validation after retries"""
```

In the router, catch these and return appropriate HTTP status codes:
- `LLMParseError` — 422 with helpful message
- `SynthesisError` — 500
- `ABCValidationError` — 500 with ABC string for debugging
- All errors return JSON: `{ "error": "ErrorType", "detail": "human readable message" }`
