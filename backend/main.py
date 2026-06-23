from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from config import settings
from database import create_db_and_tables
from routers.generate import router as generate_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    Path(settings.audio_output_dir).mkdir(parents=True, exist_ok=True)
    create_db_and_tables()
    yield


app = FastAPI(title="MoodMelody API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

Path(settings.audio_output_dir).mkdir(parents=True, exist_ok=True)
app.mount(
    "/audio",
    StaticFiles(directory=settings.audio_output_dir),
    name="audio",
)

app.include_router(generate_router)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}
