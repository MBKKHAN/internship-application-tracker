"""Application configuration loaded from environment variables."""

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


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
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://localhost"],
        validation_alias="CORS_ORIGINS",
    )
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> object:
        """Accept CORS origins as a comma-separated environment value or list."""

        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""

    return Settings()
