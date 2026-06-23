from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    gemini_api_key: str
    gemini_model: str = "gemini-2.5-flash"
    soundfont_path: str = "../soundfonts/GeneralUser.sf2"
    audio_output_dir: str = "../audio"
    database_url: str = "sqlite:///./moodmelody.db"
    max_audio_duration_seconds: int = 30
    cors_origins: list[str] = ["http://localhost:5173"]

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
