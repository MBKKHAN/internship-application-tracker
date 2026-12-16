"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime settings for the API and database."""

    app_name: str = "Internship Application Tracker"
    environment: str = "development"
    database_url: str = Field(
        default="sqlite:///./internship_tracker.db",
        validation_alias="DATABASE_URL",
    )
    jwt_secret_key: str = Field(
        default="module-b2-development-secret-change-in-production",
        validation_alias="SECRET_KEY",
    )
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://localhost"],
        validation_alias="CORS_ORIGINS",
    )
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    seed_officer_email: str | None = Field(
        default=None,
        validation_alias="SEED_OFFICER_EMAIL",
    )
    seed_officer_password: str | None = Field(
        default=None,
        validation_alias="SEED_OFFICER_PASSWORD",
    )
    seed_officer_name: str = Field(
        default="Placement Officer",
        validation_alias="SEED_OFFICER_NAME",
    )
    ai_api_key: str | None = Field(default=None, validation_alias="AI_API_KEY")
    ai_base_url: str | None = Field(default=None, validation_alias="AI_BASE_URL")
    ai_model: str | None = Field(default=None, validation_alias="AI_MODEL")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> object:
        """Accept CORS origins as a JSON list or comma-separated value."""

        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                import json

                return json.loads(stripped)
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @property
    def async_database_url(self) -> str:
        """Normalize configured database URLs to an async SQLAlchemy driver."""

        url = self.database_url
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+asyncpg://", 1)
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+asyncpg://", 1)
        if url.startswith("postgresql+psycopg://"):
            return url.replace("postgresql+psycopg://", "postgresql+asyncpg://", 1)
        if url.startswith("postgresql+asyncpg://"):
            return url
        if url.startswith("sqlite+aiosqlite://"):
            return url
        if url.startswith("sqlite://"):
            return url.replace("sqlite://", "sqlite+aiosqlite://", 1)
        raise ValueError(
            "DATABASE_URL must use PostgreSQL or SQLite; supported drivers are "
            "normalized to asyncpg or aiosqlite."
        )

    @property
    def ai_enabled(self) -> bool:
        """Return whether the explicitly optional AI integration is configured."""

        return bool(self.ai_api_key)


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""

    return Settings()
