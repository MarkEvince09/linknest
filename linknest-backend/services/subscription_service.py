from __future__ import annotations

import threading
from datetime import datetime, timezone

from database import SessionLocal
from services.logging_config import get_logger
from services.plan_service import sanitize_plan_for_storage
from services.usage_service import reset_usage_for_all_users

logger = get_logger(__name__)


def update_user_subscription(
    user,
    *,
    plan: str | None = None,
    subscription_status: str | None = None,
) -> None:
    if plan is not None:
        normalized_plan = sanitize_plan_for_storage(plan)
        user.plan = normalized_plan
        # Keep legacy fields synchronized to avoid breaking older code paths.
        user.plan_type = "premium" if normalized_plan in {"starter", "pro", "business"} else "free"
        if normalized_plan == "free":
            user.role = "free"
            user.is_admin = False
        elif normalized_plan == "business":
            user.role = "admin" if getattr(user, "is_admin", False) else "pro"
        else:
            if getattr(user, "role", "free") == "free":
                user.role = "pro"
    if subscription_status is not None:
        user.subscription_status = subscription_status.strip().lower()


class UsageResetScheduler:
    def __init__(self) -> None:
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._thread = threading.Thread(target=self._run_loop, daemon=True)
        self._thread.start()
        logger.info("Usage reset scheduler started")

    def stop(self) -> None:
        self._stop_event.set()
        logger.info("Usage reset scheduler stopped")

    def _run_loop(self) -> None:
        # Run once immediately, then every hour.
        self.run_once()
        while not self._stop_event.wait(60 * 60):
            self.run_once()

    def run_once(self) -> None:
        session = SessionLocal()
        try:
            changed = reset_usage_for_all_users(session, reference=datetime.now(timezone.utc))
            if changed:
                logger.info("Usage reset scheduler updated counters for %s users", changed)
        except Exception as exc:  # pragma: no cover - defensive logging for scheduler loop
            session.rollback()
            logger.error("Usage reset scheduler failed: %s", exc)
        finally:
            session.close()


usage_reset_scheduler = UsageResetScheduler()

