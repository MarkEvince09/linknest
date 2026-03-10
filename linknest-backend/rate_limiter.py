"""
rate_limiter.py
~~~~~~~~~~~~~~~

Centralised, pluggable rate-limiting layer for LinkNest.

Strategy
--------
* If REDIS_URL is reachable → use Redis INCR + EXPIRE (fixed-window counter).
* Otherwise              → fall back to an in-memory sliding-window deque.

Client identity (priority)
--------------------------
1. X-API-KEY header → rate-limit by the API key string itself.
2. JWT-authenticated user (resolved by caller) → rate-limit by user_id.
3. IP address fallback for anonymous/redirect requests.

Limits (defaults, all configurable via config.settings)
---------------------------------------------------------
  Role / Client type   | Requests / 60 s
  ---------------------|----------------
  IP (unauthenticated) |  60
  free                 | 100
  pro                  | 500
  admin                | 2000

An individual API key may override the above via its ``rate_limit_per_minute``
column (stored on the api_keys table or on the User model, whichever is
available; falls back to the role limit when not set).

Usage
-----
As a FastAPI dependency factory:

    @router.post("/create")
    def create_url(
        ...,
        _rl: None = Depends(rate_limit_dependency("create")),
    ): ...

For the redirect endpoint use ``ip_only=True`` so that no DB lookup is
attempted for identity resolution:

    _rl: None = Depends(rate_limit_dependency("redirect", ip_only=True))

Response headers
----------------
Every successful response (and the 429 itself) carries:
    X-RateLimit-Limit     – configured cap
    X-RateLimit-Remaining – requests remaining in this window
    X-RateLimit-Reset     – UTC Unix timestamp when the window resets
"""

from __future__ import annotations

import math
import time
from collections import defaultdict, deque
from threading import Lock
from typing import NamedTuple

from fastapi import Header, HTTPException, Request, Response, status

from config.settings import settings
from services.logging_config import get_logger

logger = get_logger(__name__)

# ---------------------------------------------------------------------------
# Configurable limits (source of truth: config/settings.py)
# ---------------------------------------------------------------------------
WINDOW_SECONDS: int = 60

ROLE_LIMITS: dict[str, int] = {
    "free":     settings.RATE_LIMIT_FREE,
    "starter":  settings.RATE_LIMIT_STARTER,
    "pro":      settings.RATE_LIMIT_PRO,
    "business": settings.RATE_LIMIT_BUSINESS,
    "admin":    settings.RATE_LIMIT_ADMIN,
    "ip":       settings.RATE_LIMIT_IP,
}


# ---------------------------------------------------------------------------
# RateLimitResult – returned from the storage backend so the dependency
# can attach the standard headers without re-querying storage.
# ---------------------------------------------------------------------------
class RateLimitResult(NamedTuple):
    limit: int
    remaining: int
    reset_at: int  # UTC Unix timestamp


# ===========================================================================
# Storage backends
# ===========================================================================

class _InMemoryBackend:
    """Thread-safe sliding-window in-memory implementation."""

    def __init__(self) -> None:
        self._windows: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check_and_increment(self, key: str, limit: int, window: int) -> RateLimitResult:
        now = time.time()
        window_start = now - window
        reset_at = math.ceil(now) + window  # conservative: next window boundary

        with self._lock:
            events = self._windows[key]
            # Evict stale entries
            while events and events[0] < window_start:
                events.popleft()

            current = len(events)
            remaining = max(0, limit - current - 1)  # -1 for the current hit

            if current >= limit:
                logger.warning("Rate limit exceeded key=%s limit=%s", key, limit)
                raise _RateLimitExceeded(limit=limit, remaining=0, reset_at=reset_at)

            events.append(now)

        # Recalculate reset as oldest-event + window
        if events and len(events) > 0:
            reset_at = math.ceil(events[0] + window)

        return RateLimitResult(limit=limit, remaining=remaining, reset_at=reset_at)


class _RedisBackend:
    """Fixed-window counter backed by Redis INCR + EXPIRE."""

    def __init__(self, redis_url: str) -> None:
        self._client = None
        try:
            import redis as _redis  # type: ignore
            client = _redis.Redis.from_url(redis_url, decode_responses=True)
            client.ping()
            self._client = client
            logger.info("Rate-limiter connected to Redis")
        except Exception as e:
            logger.warning("Rate-limiter Redis unavailable (%s), falling back to in-memory", e)

    @property
    def available(self) -> bool:
        return self._client is not None

    def check_and_increment(self, key: str, limit: int, window: int) -> RateLimitResult:
        redis_key = f"linknest:rl:{key}"
        now = time.time()
        reset_at = math.ceil(now / window) * window + window  # aligned bucket

        try:
            pipe = self._client.pipeline()  # type: ignore[union-attr]
            pipe.incr(redis_key)
            pipe.ttl(redis_key)
            count, ttl = pipe.execute()

            if ttl < 0:
                # Key was just created or has no expiry – set it
                self._client.expire(redis_key, window)  # type: ignore[union-attr]
                ttl = window

            reset_at = math.ceil(now) + ttl
            remaining = max(0, limit - count)

            if count > limit:
                logger.warning("Rate limit exceeded key=%s limit=%s", key, limit)
                raise _RateLimitExceeded(limit=limit, remaining=0, reset_at=reset_at)

            return RateLimitResult(limit=limit, remaining=remaining, reset_at=reset_at)

        except _RateLimitExceeded:
            raise
        except Exception as exc:  # pragma: no cover
            # Redis error → fail open (don't block the request)
            logger.error("Redis rate-limit error key=%s: %s", key, exc)
            return RateLimitResult(limit=limit, remaining=limit, reset_at=reset_at)


# ---------------------------------------------------------------------------
# Internal sentinel exception (not the public HTTP 429)
# ---------------------------------------------------------------------------
class _RateLimitExceeded(Exception):
    def __init__(self, limit: int, remaining: int, reset_at: int) -> None:
        self.limit = limit
        self.remaining = remaining
        self.reset_at = reset_at


# ---------------------------------------------------------------------------
# Singleton backend selection
# ---------------------------------------------------------------------------
_redis_backend = _RedisBackend(settings.REDIS_URL)
_memory_backend = _InMemoryBackend()


def _storage() -> _RedisBackend | _InMemoryBackend:
    if _redis_backend.available:
        return _redis_backend
    return _memory_backend


# ===========================================================================
# Public helpers
# ===========================================================================

def get_client_ip(request: Request) -> str:
    """Extract the real client IP, respecting X-Forwarded-For and X-Real-IP."""
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
        
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
        
    if request.client and request.client.host:
        return request.client.host
    return "unknown"



def _attach_headers(response: Response, result: RateLimitResult) -> None:
    """Attach standard rate-limit headers to an existing Response object."""
    response.headers["X-RateLimit-Limit"]     = str(result.limit)
    response.headers["X-RateLimit-Remaining"] = str(result.remaining)
    response.headers["X-RateLimit-Reset"]     = str(result.reset_at)


# ===========================================================================
# Dependency factories
# ===========================================================================

def rate_limit_dependency(scope: str, *, ip_only: bool = False):
    """
    Return a FastAPI dependency that enforces rate limiting.

    Parameters
    ----------
    scope:
        A short string used as part of the Redis / memory key so that
        different endpoints have independent counters (e.g. "create",
        "redirect", "login").
    ip_only:
        When True, always use IP-based limiting regardless of auth context.
        Use this for the redirect endpoint where no user DB lookup is made.
    """

    async def _dependency(
        request: Request,
        response: Response,
        x_api_key: str | None = Header(default=None, alias="X-API-KEY"),
    ) -> None:
        # ------------------------------------------------------------------ #
        # 1. Determine client identity & applicable limit                     #
        # ------------------------------------------------------------------ #
        client_ip = get_client_ip(request)

        if ip_only:
            # Pure IP-based: used for /{short_code} redirect
            rl_key = f"{scope}:ip:{client_ip}"
            limit  = ROLE_LIMITS["ip"]
        elif x_api_key:
            # API key takes highest priority
            # We look up the key's per-minute override from request.state
            # (populated by get_current_user_for_api_or_jwt dependency) or
            # fall back to the role limit. We deliberately avoid a DB call
            # here to keep rate-limiting lightweight.
            api_key_limit: int | None = getattr(request.state, "api_key_rate_limit", None)
            user_role: str = getattr(request.state, "user_role", "free")

            limit  = api_key_limit if api_key_limit is not None else ROLE_LIMITS.get(user_role, ROLE_LIMITS["free"])
            rl_key = f"{scope}:apikey:{x_api_key[:16]}"  # truncate for key safety
        else:
            # JWT user or anonymous
            user_role = getattr(request.state, "user_role", None)
            user_id   = getattr(request.state, "user_id",   None)

            if user_id is not None:
                limit  = ROLE_LIMITS.get(user_role or "free", ROLE_LIMITS["free"])
                rl_key = f"{scope}:user:{user_id}"
            else:
                limit  = ROLE_LIMITS["ip"]
                rl_key = f"{scope}:ip:{client_ip}"

        # ------------------------------------------------------------------ #
        # 2. Check counter                                                    #
        # ------------------------------------------------------------------ #
        try:
            result = _storage().check_and_increment(rl_key, limit, WINDOW_SECONDS)
        except _RateLimitExceeded as exc:
            # We raise a proper HTTPException so FastAPI can handle it
            # consistently (middleware, exception handlers, etc.)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Try again later.",
                headers={
                    "X-RateLimit-Limit":     str(exc.limit),
                    "X-RateLimit-Remaining": str(exc.remaining),
                    "X-RateLimit-Reset":     str(exc.reset_at),
                },
            )

        # ------------------------------------------------------------------ #
        # 3. Attach informational headers on success                          #
        # ------------------------------------------------------------------ #
        _attach_headers(response, result)

    return _dependency


# ---------------------------------------------------------------------------
# Legacy shim – keeps existing ``rate_limit("scope", limit=N, window_seconds=W)``
# call-sites in main.py working without modification.
# ---------------------------------------------------------------------------
def rate_limit(scope: str, limit: int, window_seconds: int):  # noqa: D401
    """Backwards-compatible wrapper around the new dependency factory.

    The ``limit`` and ``window_seconds`` arguments are accepted but *ignored*:
    limits are now driven by role/API-key config in settings.py.  The shim
    simply delegates to ``rate_limit_dependency``, choosing ``ip_only=True``
    for the redirect scope (to match original behaviour).
    """
    _ip_only = scope == "redirect"

    async def _dependency(
        request: Request,
        response: Response,
        x_api_key: str | None = Header(default=None, alias="X-API-KEY"),
    ) -> None:
        dep = rate_limit_dependency(scope, ip_only=_ip_only)
        await dep(request=request, response=response, x_api_key=x_api_key)

    return _dependency
