from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from config.settings import settings
from services.logging_config import get_logger

logger = get_logger(__name__)
DATABASE_URL = settings.DATABASE_URL


def ensure_database_exists() -> None:
    url = make_url(DATABASE_URL)
    if not url.database:
        raise RuntimeError("DATABASE_URL must include a database name")

    # CREATE DATABASE requires a server-level URL without database selected.
    server_url = url.set(database=None)
    bootstrap_engine = create_engine(server_url, isolation_level="AUTOCOMMIT")
    with bootstrap_engine.connect() as connection:
        connection.execute(text(f"CREATE DATABASE IF NOT EXISTS `{url.database}`"))
    bootstrap_engine.dispose()
    logger.info("Database ensured: %s", url.database)


ensure_database_exists()

# Standard production pooling for MySQL/MariaDB
# pool_size: number of connections to keep open
# max_overflow: extra connections to open if limit is hit
# pool_recycle: re-open connections after 1 hour (MySQL default timeout is 8h)
# pool_pre_ping: vital for robust cloud DB connections
engine = create_engine(
    DATABASE_URL,
    pool_size=10,
    max_overflow=20,
    pool_recycle=3600,
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
