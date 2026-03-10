from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str = Field(...)
    SECRET_KEY: str = Field(...)
    JWT_ALGORITHM: str = "HS256"
    REDIS_URL: str = "redis://localhost:6379/0"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # ---------------------------------------------------------------------------
    # Rate-limit defaults (requests per 60-second window)
    # Override any of these in .env to tune limits without code changes.
    # ---------------------------------------------------------------------------
    # Legacy single-value kept for backwards compatibility
    RATE_LIMIT_PER_MINUTE: int = 60

    # Unauthenticated / IP-only clients (e.g. redirect endpoint)
    RATE_LIMIT_IP: int = 60
    # Authenticated users, by role
    RATE_LIMIT_FREE: int = 100
    RATE_LIMIT_STARTER: int = 250
    RATE_LIMIT_PRO: int = 500
    RATE_LIMIT_BUSINESS: int = 1000
    RATE_LIMIT_ADMIN: int = 5000

    # ---------------------------------------------------------------------------
    # Production / HTTPS Settings
    # ---------------------------------------------------------------------------
    # Enforce HTTPS redirect for all incoming requests (e.g. http -> https)
    ENFORCE_HTTPS: bool = False
    # Use HSTS (HTTP Strict Transport Security) headers for browsers
    ENABLE_HSTS: bool = False
    HSTS_MAX_AGE: int = 31536000  # 1 year in seconds
    HSTS_INCLUDE_SUBDOMAINS: bool = True
    # Trusted hosts for Host header validation in production
    TRUSTED_HOSTS: list[str] = ["localhost", "127.0.0.1"]

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
