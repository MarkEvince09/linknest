from datetime import datetime, timezone

from config.settings import settings
from services.logging_config import get_logger

logger = get_logger(__name__)

try:
    import redis
except ImportError:  # pragma: no cover
    redis = None


import json

class RedisCacheClient:
    def __init__(self, redis_url: str) -> None:
        self._client = None
        if redis is None:
            logger.warning("redis package not installed; caching disabled")
            return

        try:
            client = redis.Redis.from_url(redis_url, decode_responses=True)
            client.ping()
            self._client = client
            logger.info("Redis cache connected")
        except Exception:
            self._client = None
            logger.warning("Redis unavailable; falling back to DB-only mode")

    def _key(self, short_code: str) -> str:
        return f"linknest:short_url:{short_code.lower()}"

    def get_link_data(self, short_code: str) -> dict | None:
        """Fetch link metadata from cache."""
        if not self._client:
            return None
        try:
            data = self._client.get(self._key(short_code))
            return json.loads(data) if data else None
        except Exception:
            return None

    def set_link_data(self, short_code: str, data: dict, ttl_seconds: int = 3600) -> None:
        """Store link metadata in cache."""
        if not self._client:
            return
        try:
            self._client.setex(self._key(short_code), ttl_seconds, json.dumps(data, default=str))
        except Exception:
            return

    def delete_short_code(self, short_code: str) -> None:
        if not self._client:
            return
        try:
            self._client.delete(self._key(short_code))
        except Exception:
            return


def calculate_cache_ttl(expires_at: datetime | None) -> int:
    default_ttl = 3600
    if expires_at is None:
        return default_ttl

    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    seconds_remaining = int((expires_at - datetime.now(timezone.utc)).total_seconds())
    if seconds_remaining <= 0:
        return 1
    return min(default_ttl, seconds_remaining)


redis_cache = RedisCacheClient(settings.REDIS_URL)
