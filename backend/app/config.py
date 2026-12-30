import os
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Settings:
    database_url: str
    secret_key: str
    r2_bucket: str | None
    r2_endpoint: str | None
    r2_access_key_id: str | None
    r2_secret_access_key: str | None
    local_pdf_dir: str
    frontend_dir: str | None
    max_pdf_bytes: int = 50 * 1024 * 1024
    groq_api_key: str | None = None
    groq_model: str = "openai/gpt-oss-120b"
    openrouter_api_key: str | None = None
    openrouter_model: str = "z-ai/glm-5.3:free"
    ai_users: frozenset[str] = field(default_factory=lambda: frozenset({"karel"}))
    ai_daily_limit: int = 20


def _ai_users() -> frozenset[str]:
    raw = os.environ.get("AI_USERS", "karel")
    return frozenset(name.strip().lower() for name in raw.split(",") if name.strip())


def load_settings() -> Settings:
    database_url = os.environ.get("DATABASE_URL", "sqlite:///./data/app.db")
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql+psycopg://", 1)
    elif database_url.startswith("postgresql://"):
        database_url = database_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return Settings(
        database_url=database_url,
        secret_key=os.environ.get("SECRET_KEY", "dev-only-change-me"),
        r2_bucket=os.environ.get("R2_BUCKET"),
        r2_endpoint=os.environ.get("R2_ENDPOINT"),
        r2_access_key_id=os.environ.get("R2_ACCESS_KEY_ID"),
        r2_secret_access_key=os.environ.get("R2_SECRET_ACCESS_KEY"),
        local_pdf_dir=os.environ.get("LOCAL_PDF_DIR", "./data/pdf"),
        frontend_dir=os.environ.get("FRONTEND_DIR"),
        groq_api_key=os.environ.get("GROQ_API_KEY"),
        groq_model=os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b"),
        openrouter_api_key=os.environ.get("OPENROUTER_API_KEY"),
        openrouter_model=os.environ.get("OPENROUTER_MODEL", "z-ai/glm-5.3:free"),
        ai_users=_ai_users(),
        ai_daily_limit=int(os.environ.get("AI_DAILY_LIMIT", "20")),
    )
