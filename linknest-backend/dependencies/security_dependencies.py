"""
dependencies/security_dependencies.py
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

Middleware to intercept and block banned IP addresses.
"""

from __future__ import annotations

from fastapi import Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

from database import get_db
from rate_limiter import get_client_ip
from services.security_service import is_ip_blocked


class AbuseMiddleware(BaseHTTPMiddleware):
    """Checks if the incoming IP is in the 'blocked_ips' table."""

    def __init__(self, app: ASGIApp) -> None:
        super().__init__(app)

    async def dispatch(self, request: Request, call_next):
        ip_address = get_client_ip(request)
        
        # Don't check static files, etc.
        if request.url.path.startswith("/static") or request.url.path == "/health":
            return await call_next(request)

        # Get a DB session
        db_gen = get_db()
        db = next(db_gen)
        try:
            if is_ip_blocked(db, ip_address):
                return JSONResponse(
                    status_code=status.HTTP_403_FORBIDDEN,
                    content={"detail": "Access forbidden. Your IP has been flagged for abnormal behavior."}
                )
        finally:
            try:
                next(db_gen)
            except StopIteration:
                pass

        return await call_next(request)
