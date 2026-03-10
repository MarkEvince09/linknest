"""
dependencies/rate_limit_dependencies.py
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

FastAPI middleware helper that injects rate-limit context into request.state.

Why this exists
---------------
The rate-limiter dependency runs *before* the main auth dependency in
FastAPI's dependency graph.  To know the caller's role without duplicating
DB queries we use a lightweight middleware that tries to decode the JWT /
API-key header and writes the results to ``request.state``.  This is
best-effort: any failure is silently ignored and the rate-limiter falls back
to IP-based limits.

Fields written to request.state
--------------------------------
* ``user_id``            – int | None
* ``user_role``          – str | None  ("free" / "pro" / "admin")
* ``api_key_rate_limit`` – int | None  (per-key override from db, if any)
"""

from __future__ import annotations

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

from config.settings import settings
from services.logging_config import get_logger

logger = get_logger(__name__)

_ALGORITHM = settings.JWT_ALGORITHM
_SECRET    = settings.SECRET_KEY


class RateLimitContextMiddleware(BaseHTTPMiddleware):
    """Populate request.state with auth context for the rate-limiter."""

    def __init__(self, app: ASGIApp) -> None:
        super().__init__(app)

    async def dispatch(self, request: Request, call_next):
        # Defaults
        request.state.user_id            = None
        request.state.user_role          = None
        request.state.api_key_rate_limit = None

        # ------------------------------------------------------------------ #
        # Try API key first                                                   #
        # ------------------------------------------------------------------ #
        api_key_raw = request.headers.get("X-API-KEY")
        if api_key_raw:
            try:
                from database import get_db as _get_db  # local import to avoid circulars
                from services.api_key_service import hash_api_key
                import models as _models

                db_gen = _get_db()
                db = next(db_gen)
                try:
                    hashed = hash_api_key(api_key_raw)
                    user = db.query(_models.User).filter(_models.User.api_key == hashed).first()
                    if user and user.is_active:
                        from auth import get_user_role
                        request.state.user_id   = user.id
                        request.state.user_role = get_user_role(user)
                        # If the User model exposes rate_limit_per_minute use it
                        per_key_limit = getattr(user, "rate_limit_per_minute", None)
                        if per_key_limit:
                            request.state.api_key_rate_limit = int(per_key_limit)
                finally:
                    try:
                        next(db_gen)
                    except StopIteration:
                        pass
            except Exception as exc:  # pragma: no cover
                logger.debug("RateLimitContextMiddleware: API key lookup failed: %s", exc)

        # ------------------------------------------------------------------ #
        # Try JWT                                                             #
        # ------------------------------------------------------------------ #
        if request.state.user_id is None:
            auth_header = request.headers.get("Authorization", "")
            if auth_header.startswith("Bearer "):
                token = auth_header[7:]
                try:
                    from jose import jwt, JWTError
                    payload = jwt.decode(token, _SECRET, algorithms=[_ALGORITHM])
                    user_id  = payload.get("user_id")
                    role     = payload.get("role")
                    if user_id is not None:
                        request.state.user_id   = int(user_id)
                        request.state.user_role = role or "free"
                except Exception:
                    pass  # Expired / invalid token – fall back to IP limits

        response = await call_next(request)
        return response
