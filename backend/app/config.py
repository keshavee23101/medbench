import os
from dataclasses import dataclass, field


def _list(name: str, default: str) -> list[str]:
    return [x.strip() for x in os.getenv(name, default).split(",") if x.strip()]


@dataclass(frozen=True)
class Settings:
    env: str = os.getenv("APP_ENV", "local")
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./medbench.db")
    jwt_secret: str = os.getenv("JWT_SECRET", "dev-only-change-me-not-for-production-use")
    access_minutes: int = int(os.getenv("ACCESS_TOKEN_MINUTES", "60"))
    refresh_days: int = int(os.getenv("REFRESH_TOKEN_DAYS", "14"))
    cors_origins: list[str] = field(default_factory=lambda: _list(
        "CORS_ORIGINS", "http://localhost:5173,http://localhost:3000"))
    gdm_service_url: str = os.getenv("GDM_SERVICE_URL", "http://localhost:8000")
    model_service_timeout: float = float(os.getenv("MODEL_SERVICE_TIMEOUT", "10"))
    paddle_webhook_secret: str = os.getenv("PADDLE_WEBHOOK_SECRET", "")
    seed_admin_email: str = os.getenv("SEED_ADMIN_EMAIL", "admin@medbench.in")
    seed_admin_password: str = os.getenv("SEED_ADMIN_PASSWORD", "ChangeMe!2026")


settings = Settings()

if settings.env != "local" and settings.jwt_secret == "dev-only-change-me-not-for-production-use":
    raise RuntimeError("Set JWT_SECRET outside local development.")
