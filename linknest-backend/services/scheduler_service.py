import threading
from datetime import datetime, timezone

from sqlalchemy import func

import models
from database import SessionLocal
from redis_client import redis_cache
from services.logging_config import get_logger

logger = get_logger(__name__)


class ExpiredLinksScheduler:
    def __init__(self) -> None:
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return

        self._thread = threading.Thread(target=self._run_loop, daemon=True)
        self._thread.start()
        logger.info("Expired links scheduler started")

    def stop(self) -> None:
        self._stop_event.set()
        logger.info("Expired links scheduler stopped")

    def _run_loop(self) -> None:
        # Run a pass immediately, then every minute.
        self.run_once()
        while not self._stop_event.wait(60):  # 60 seconds interval
            self.run_once()

    def run_once(self) -> None:
        session = SessionLocal()
        try:
            now = datetime.now(timezone.utc)
            expired_links = (
                session.query(models.ShortURL)
                .filter(
                    models.ShortURL.expires_at.is_not(None),
                    models.ShortURL.expires_at < now,
                    models.ShortURL.is_active.is_(True),
                    models.ShortURL.is_deleted.is_(False),
                )
                .all()
            )

            if not expired_links:
                return

            for link in expired_links:
                link.is_active = False
                redis_cache.delete_short_code(link.short_code)

            session.commit()
            logger.info("Expired link cleanup deactivated %s links", len(expired_links))
        except Exception as exc:
            session.rollback()
            logger.error("Expired link cleanup failed: %s", exc)
        finally:
            session.close()


expired_links_scheduler = ExpiredLinksScheduler()
