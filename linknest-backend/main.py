import random
import re
import string
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlencode

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
import qrcode
from qrcode.image.svg import SvgImage
from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from sqlalchemy import func, inspect, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

import models
from auth import get_current_user, get_user_role
from dependencies.auth_dependencies import (
    get_current_user_for_api_or_jwt,
)
from database import engine, get_db
from plans import get_plan_limit
from config.settings import settings
from rate_limiter import get_client_ip, rate_limit, rate_limit_dependency
from dependencies.rate_limit_dependencies import RateLimitContextMiddleware
from dependencies.security_dependencies import AbuseMiddleware
from services.security_service import report_security_event
from redis_client import calculate_cache_ttl, redis_cache
from routers.admin_routes import router as admin_router
from routers.auth_routes import router as auth_router
from routers.bio_routes import router as bio_router
from routers.bulk_routes import router as bulk_router
from routers.subscription_routes import router as subscription_router
from routers.workflow_routes import router as workflow_router
from schemas import (
    GenerateQRRequest,
    ApiKeyResponse,
    DeviceBreakdown,
    QRAnalyticsResponse,
    QRGenerateResponse,
    QRScanResponse,
    ScheduleLinkRequest,
    ShortURLCreate,
    ShortURLUpdate,
    ShortURLResponse,
    SubscriptionSummaryResponse,
    TeamAddMemberRequest,
    TeamMemberResponse,
    ToggleLinkResponse,
)
from services.api_key_service import generate_api_key, hash_api_key
from services.click_tracking_service import (
    get_geo_location,
    parse_user_agent,
    sanitize_header_value,
)
from services.logging_config import configure_logging, get_logger
from services.scheduler_service import expired_links_scheduler
from routers.analytics_routes import router as analytics_router
from services.plan_service import (
    PlanValidationError,
    ensure_alias_quota,
    ensure_feature_access,
    ensure_link_quota,
    ensure_subscription_active,
    get_plan_config,
    get_user_plan,
)
from services.usage_service import (
    increment_alias_usage,
    increment_link_usage,
    sync_and_commit_usage_if_needed,
    usage_payload,
)
from services.workflow_service import (
    apply_creation_workflows,
    resolve_redirect_workflow_target,
)
from routers.dashboard_routes import router as dashboard_router

configure_logging()
app = FastAPI()

# Global cache metrics & background components
CACHE_HITS = 0
CACHE_MISSES = 0
from services.subscription_service import usage_reset_scheduler


@app.exception_handler(PlanValidationError)
def handle_plan_validation_error(_: Request, exc: PlanValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error_code": exc.error_code,
            "message": exc.message,
            "upgrade_suggestion": exc.upgrade_suggestion,
        },
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ] + settings.TRUSTED_HOSTS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# IP abuse jail middleware runs first – blocks flagged IPs immediately
app.add_middleware(AbuseMiddleware)

# Rate-limit context middleware – must be added AFTER CORS so it runs on every
# non-static request and can inspect auth headers before endpoint deps execute.
app.add_middleware(RateLimitContextMiddleware)

# ---------------------------------------------------------------------------
# Production Hardening & HTTPS
# ---------------------------------------------------------------------------
if settings.ENFORCE_HTTPS:
    app.add_middleware(HTTPSRedirectMiddleware)

if settings.TRUSTED_HOSTS:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.TRUSTED_HOSTS)

@app.middleware("http")
async def add_hsts_header(request: Request, call_next):
    response = await call_next(request)
    if settings.ENABLE_HSTS:
        include_sub = "; includeSubDomains" if settings.HSTS_INCLUDE_SUBDOMAINS else ""
        response.headers["Strict-Transport-Security"] = (
            f"max-age={settings.HSTS_MAX_AGE}{include_sub}"
        )
    return response

logger = get_logger(__name__)
RESERVED_ALIASES = {"admin", "api", "docs", "redoc", "openapi.json"}
QR_SOURCE_PARAM_KEY = "src"
QR_SOURCE_VALUE = "qr"
BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
QR_STATIC_DIR = STATIC_DIR / "qr"
QR_STATIC_DIR.mkdir(parents=True, exist_ok=True)
LOCAL_BACKEND_BASE_URL = settings.LOCAL_BACKEND_BASE_URL

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

def ensure_schema_columns() -> None:
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    with engine.begin() as connection:
        if "short_urls" in table_names:
            short_url_columns = {col["name"]: col for col in inspector.get_columns("short_urls")}
            if "created_at" not in short_url_columns:
                connection.execute(
                    text("ALTER TABLE short_urls ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP")
                )
            if "expires_at" not in short_url_columns:
                connection.execute(text("ALTER TABLE short_urls ADD COLUMN expires_at DATETIME NULL"))
            if "batch_id" not in short_url_columns:
                connection.execute(text("ALTER TABLE short_urls ADD COLUMN batch_id VARCHAR(100) NULL"))
            if "custom_alias_used" not in short_url_columns:
                connection.execute(
                    text("ALTER TABLE short_urls ADD COLUMN custom_alias_used BOOLEAN NOT NULL DEFAULT 0")
                )
            if "is_deleted" not in short_url_columns:
                connection.execute(
                    text("ALTER TABLE short_urls ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT 0")
                )
            if "deleted_at" not in short_url_columns:
                connection.execute(text("ALTER TABLE short_urls ADD COLUMN deleted_at DATETIME NULL"))
            if "is_active" not in short_url_columns:
                connection.execute(
                    text("ALTER TABLE short_urls ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1")
                )
            if "scheduled_time" not in short_url_columns:
                connection.execute(text("ALTER TABLE short_urls ADD COLUMN scheduled_time DATETIME NULL"))
            if "password_hash" not in short_url_columns:
                connection.execute(text("ALTER TABLE short_urls ADD COLUMN password_hash VARCHAR(255) NULL"))
            if "user_id" not in short_url_columns:
                # Keep NULL-able during migration to avoid failing on existing rows.
                # New rows are always created with authenticated owners.
                connection.execute(text("ALTER TABLE short_urls ADD COLUMN user_id INTEGER NULL"))
            short_url_foreign_keys = inspector.get_foreign_keys("short_urls")
            has_user_fk = any(
                fk.get("referred_table") == "users" and "user_id" in (fk.get("constrained_columns") or [])
                for fk in short_url_foreign_keys
            )
            if not has_user_fk and "users" in table_names:
                connection.execute(
                    text(
                        """
                        ALTER TABLE short_urls
                        ADD CONSTRAINT fk_short_urls_user_id
                        FOREIGN KEY (user_id) REFERENCES users(id)
                        ON DELETE CASCADE
                        """
                    )
                )

            short_code_column = short_url_columns.get("short_code")
            if short_code_column is not None:
                length = getattr(short_code_column.get("type"), "length", None)
                if length is not None and int(length) < 15:
                    connection.execute(text("ALTER TABLE short_urls MODIFY COLUMN short_code VARCHAR(15)"))

        if "users" in table_names:
            user_columns = {col["name"]: col for col in inspector.get_columns("users")}
            if "username" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN username VARCHAR(100) NULL"))
            if "password_hash" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NULL"))
                if "hashed_password" in user_columns:
                    connection.execute(text("UPDATE users SET password_hash = hashed_password WHERE password_hash IS NULL"))
            if "role" not in user_columns:
                connection.execute(
                    text("ALTER TABLE users ADD COLUMN role ENUM('free','pro','admin') NOT NULL DEFAULT 'free'")
                )
                # Bootstrap role from legacy flags when migrating.
                connection.execute(
                    text(
                        """
                        UPDATE users
                        SET role = CASE
                            WHEN is_admin = 1 THEN 'admin'
                            WHEN plan_type = 'premium' THEN 'pro'
                            ELSE 'free'
                        END
                        """
                    )
                )
            if "is_active" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1"))
            if "plan_type" not in user_columns:
                connection.execute(
                    text("ALTER TABLE users ADD COLUMN plan_type ENUM('free','premium') NOT NULL DEFAULT 'free'")
                )
            if "link_limit" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN link_limit INTEGER NOT NULL DEFAULT 10"))
            if "is_admin" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT 0"))
            if "api_key" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN api_key VARCHAR(255) NULL UNIQUE"))
            if "plan" not in user_columns:
                connection.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN plan ENUM('free','starter','pro','business') NOT NULL DEFAULT 'free'"
                    )
                )
                connection.execute(
                    text(
                        """
                        UPDATE users
                        SET plan = CASE
                            WHEN role = 'admin' THEN 'business'
                            WHEN role = 'pro' THEN 'pro'
                            WHEN plan_type = 'premium' THEN 'pro'
                            ELSE 'free'
                        END
                        """
                    )
                )
            if "subscription_status" not in user_columns:
                connection.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN subscription_status ENUM('active','canceled','expired') NOT NULL DEFAULT 'active'"
                    )
                )
            if "monthly_link_count" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN monthly_link_count INTEGER NOT NULL DEFAULT 0"))
            if "monthly_alias_count" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN monthly_alias_count INTEGER NOT NULL DEFAULT 0"))
            if "api_calls_today" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN api_calls_today INTEGER NOT NULL DEFAULT 0"))
            if "api_last_reset_date" not in user_columns:
                connection.execute(text("ALTER TABLE users ADD COLUMN api_last_reset_date DATE NULL"))
                connection.execute(text("UPDATE users SET api_last_reset_date = CURRENT_DATE"))
            # Keep role synchronized with legacy plan/is_admin fields during transition.
            connection.execute(text("UPDATE users SET role = 'admin' WHERE is_admin = 1"))
            connection.execute(
                text(
                    """
                    UPDATE users
                    SET role = 'pro'
                    WHERE is_admin = 0
                      AND plan_type = 'premium'
                      AND role = 'free'
                    """
                )
            )
            # Ensure legacy users get a unique username placeholder.
            connection.execute(
                text(
                    """
                    UPDATE users
                    SET username = CONCAT('user', id)
                    WHERE username IS NULL OR username = ''
                    """
                )
            )
            if "hashed_password" in user_columns:
                connection.execute(
                    text(
                        """
                        UPDATE users
                        SET password_hash = hashed_password
                        WHERE (password_hash IS NULL OR password_hash = '')
                          AND hashed_password IS NOT NULL
                        """
                    )
                )
            connection.execute(text("ALTER TABLE users MODIFY COLUMN password_hash VARCHAR(255) NOT NULL"))
            connection.execute(text("ALTER TABLE users MODIFY COLUMN username VARCHAR(100) NOT NULL"))
            user_indexes = {idx["name"] for idx in inspector.get_indexes("users")}
            user_unique_constraints = inspector.get_unique_constraints("users")
            has_username_unique = any(
                "username" in (constraint.get("column_names") or [])
                for constraint in user_unique_constraints
            )
            if "idx_users_username" not in user_indexes and not has_username_unique:
                connection.execute(text("CREATE UNIQUE INDEX idx_users_username ON users (username)"))
            if "idx_users_plan" not in user_indexes:
                connection.execute(text("CREATE INDEX idx_users_plan ON users (plan)"))
            if "idx_users_subscription_status" not in user_indexes:
                connection.execute(text("CREATE INDEX idx_users_subscription_status ON users (subscription_status)"))

        # Ensure short_urls.user_id ownership index and FK exist.
        if "short_urls" in table_names:
            short_url_indexes = {idx["name"] for idx in inspector.get_indexes("short_urls")}
            if "idx_short_urls_user_id" not in short_url_indexes:
                connection.execute(text("CREATE INDEX idx_short_urls_user_id ON short_urls (user_id)"))
            if "idx_short_urls_batch_id" not in short_url_indexes:
                connection.execute(text("CREATE INDEX idx_short_urls_batch_id ON short_urls (batch_id)"))


        if "teams" not in table_names:
            connection.execute(
                text(
                    """
                    CREATE TABLE teams (
                        id INTEGER NOT NULL AUTO_INCREMENT,
                        owner_id INTEGER NOT NULL,
                        member_id INTEGER NOT NULL,
                        role ENUM('owner','admin','editor','viewer') NOT NULL DEFAULT 'viewer',
                        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        CONSTRAINT fk_teams_owner_id
                            FOREIGN KEY (owner_id) REFERENCES users(id)
                            ON DELETE CASCADE,
                        CONSTRAINT fk_teams_member_id
                            FOREIGN KEY (member_id) REFERENCES users(id)
                            ON DELETE CASCADE
                    )
                    """
                )
            )
            connection.execute(text("CREATE INDEX idx_teams_owner_id ON teams (owner_id)"))
            connection.execute(text("CREATE INDEX idx_teams_member_id ON teams (member_id)"))
        else:
            team_indexes = {idx["name"] for idx in inspector.get_indexes("teams")}
            if "idx_teams_owner_id" not in team_indexes:
                connection.execute(text("CREATE INDEX idx_teams_owner_id ON teams (owner_id)"))
            if "idx_teams_member_id" not in team_indexes:
                connection.execute(text("CREATE INDEX idx_teams_member_id ON teams (member_id)"))


        if "workflows" not in table_names:
            connection.execute(
                text(
                    """
                    CREATE TABLE workflows (
                        id INTEGER NOT NULL AUTO_INCREMENT,
                        user_id INTEGER NOT NULL,
                        name VARCHAR(255) NULL,
                        rule_type VARCHAR(100) NOT NULL,
                        rule_config JSON NULL,
                        is_active BOOLEAN NOT NULL DEFAULT 1,
                        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        CONSTRAINT fk_workflows_user_id
                            FOREIGN KEY (user_id) REFERENCES users(id)
                            ON DELETE CASCADE
                    )
                    """
                )
            )
            connection.execute(text("CREATE INDEX idx_workflows_user_id ON workflows (user_id)"))
            connection.execute(text("CREATE INDEX idx_workflows_rule_type ON workflows (rule_type)"))
        else:
            workflow_columns = {col["name"]: col for col in inspector.get_columns("workflows")}
            if "is_active" not in workflow_columns:
                connection.execute(text("ALTER TABLE workflows ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1"))
            workflow_indexes = {idx["name"] for idx in inspector.get_indexes("workflows")}
            if "idx_workflows_user_id" not in workflow_indexes:
                connection.execute(text("CREATE INDEX idx_workflows_user_id ON workflows (user_id)"))
            if "idx_workflows_rule_type" not in workflow_indexes:
                connection.execute(text("CREATE INDEX idx_workflows_rule_type ON workflows (rule_type)"))

        if "qr_codes" not in table_names:
            connection.execute(
                text(
                    """
                    CREATE TABLE qr_codes (
                        id INTEGER NOT NULL AUTO_INCREMENT,
                        short_url_id INTEGER NOT NULL,
                        qr_image_path VARCHAR(255) NULL,
                        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        CONSTRAINT fk_qr_codes_short_url_id
                            FOREIGN KEY (short_url_id) REFERENCES short_urls(id)
                            ON DELETE CASCADE
                    )
                    """
                )
            )
            connection.execute(text("CREATE INDEX idx_qr_codes_short_url_id ON qr_codes (short_url_id)"))
        else:
            qr_code_columns = {col["name"]: col for col in inspector.get_columns("qr_codes")}
            if "qr_image_path" not in qr_code_columns:
                connection.execute(text("ALTER TABLE qr_codes ADD COLUMN qr_image_path VARCHAR(255) NULL"))
            qr_code_indexes = {idx["name"] for idx in inspector.get_indexes("qr_codes")}
            if "idx_qr_codes_short_url_id" not in qr_code_indexes:
                connection.execute(text("CREATE INDEX idx_qr_codes_short_url_id ON qr_codes (short_url_id)"))

        if "qr_clicks" not in table_names:
            connection.execute(
                text(
                    """
                    CREATE TABLE qr_clicks (
                        id INTEGER NOT NULL AUTO_INCREMENT,
                        qr_code_id INTEGER NOT NULL,
                        ip_address VARCHAR(45) NULL,
                        user_agent TEXT NULL,
                        referrer TEXT NULL,
                        clicked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        CONSTRAINT fk_qr_clicks_qr_code_id
                            FOREIGN KEY (qr_code_id) REFERENCES qr_codes(id)
                            ON DELETE CASCADE
                    )
                    """
                )
            )
            connection.execute(text("CREATE INDEX idx_qr_clicks_qr_code_id ON qr_clicks (qr_code_id)"))
            connection.execute(text("CREATE INDEX idx_qr_clicks_clicked_at ON qr_clicks (clicked_at)"))
        else:
            qr_click_columns = {col["name"]: col for col in inspector.get_columns("qr_clicks")}
            if "referrer" not in qr_click_columns:
                connection.execute(text("ALTER TABLE qr_clicks ADD COLUMN referrer TEXT NULL"))
            qr_click_indexes = {idx["name"] for idx in inspector.get_indexes("qr_clicks")}
            if "idx_qr_clicks_qr_code_id" not in qr_click_indexes:
                connection.execute(text("CREATE INDEX idx_qr_clicks_qr_code_id ON qr_clicks (qr_code_id)"))
            if "idx_qr_clicks_clicked_at" not in qr_click_indexes:
                connection.execute(text("CREATE INDEX idx_qr_clicks_clicked_at ON qr_clicks (clicked_at)"))

        # --- Security & Audit Tables ---
        if "security_events" not in table_names:
            connection.execute(
                text(
                    """
                    CREATE TABLE security_events (
                        id INTEGER NOT NULL AUTO_INCREMENT,
                        ip_address VARCHAR(45) NOT NULL,
                        event_type VARCHAR(50) NOT NULL,
                        severity INTEGER NOT NULL DEFAULT 1,
                        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id)
                    )
                    """
                )
            )
            connection.execute(text("CREATE INDEX idx_security_events_ip_address ON security_events (ip_address)"))
            connection.execute(text("CREATE INDEX idx_security_events_created_at ON security_events (created_at)"))

        if "blocked_ips" not in table_names:
            connection.execute(
                text(
                    """
                    CREATE TABLE blocked_ips (
                        ip_address VARCHAR(45) NOT NULL,
                        reason VARCHAR(255) NOT NULL,
                        expires_at DATETIME NULL,
                        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (ip_address)
                    )
                    """
                )
            )
            connection.execute(text("CREATE INDEX idx_blocked_ips_expires_at ON blocked_ips (expires_at)"))

        if "link_clicks" not in table_names:
            connection.execute(
                text(
                    """
                    CREATE TABLE link_clicks (
                        id INTEGER NOT NULL AUTO_INCREMENT,
                        short_url_id INTEGER NOT NULL,
                        ip_address VARCHAR(45) NULL,
                        user_agent TEXT NULL,
                        device_type VARCHAR(50) NULL,
                        browser VARCHAR(100) NULL,
                        os VARCHAR(100) NULL,
                        referrer TEXT NULL,
                        country VARCHAR(100) NULL,
                        city VARCHAR(100) NULL,
                        latitude VARCHAR(50) NULL,
                        longitude VARCHAR(50) NULL,
                        clicked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        CONSTRAINT fk_link_clicks_short_url_id
                            FOREIGN KEY (short_url_id) REFERENCES short_urls(id)
                            ON DELETE CASCADE
                    )
                    """
                )
            )
            connection.execute(text("CREATE INDEX idx_link_clicks_short_url_id ON link_clicks (short_url_id)"))
            connection.execute(text("CREATE INDEX idx_link_clicks_clicked_at ON link_clicks (clicked_at)"))
        else:
            link_click_columns = {col["name"]: col for col in inspector.get_columns("link_clicks")}
            if "ip_address" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN ip_address VARCHAR(45) NULL"))
            if "user_agent" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN user_agent TEXT NULL"))
            if "device_type" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN device_type VARCHAR(50) NULL"))
            if "browser" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN browser VARCHAR(100) NULL"))
            if "os" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN os VARCHAR(100) NULL"))
            if "referrer" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN referrer TEXT NULL"))
            if "country" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN country VARCHAR(100) NULL"))
            if "city" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN city VARCHAR(100) NULL"))
            if "latitude" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN latitude VARCHAR(50) NULL"))
            if "longitude" not in link_click_columns:
                connection.execute(text("ALTER TABLE link_clicks ADD COLUMN longitude VARCHAR(50) NULL"))
            if "clicked_at" not in link_click_columns:
                connection.execute(
                    text("ALTER TABLE link_clicks ADD COLUMN clicked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP")
                )
            link_click_indexes = {idx["name"] for idx in inspector.get_indexes("link_clicks")}
            if "idx_link_clicks_short_url_id" not in link_click_indexes:
                connection.execute(text("CREATE INDEX idx_link_clicks_short_url_id ON link_clicks (short_url_id)"))
            if "idx_link_clicks_clicked_at" not in link_click_indexes:
                connection.execute(text("CREATE INDEX idx_link_clicks_clicked_at ON link_clicks (clicked_at)"))


# Create tables and missing columns automatically.
ensure_schema_columns()
models.Base.metadata.create_all(bind=engine)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(analytics_router)
app.include_router(bulk_router)
app.include_router(workflow_router)
app.include_router(subscription_router)
app.include_router(bio_router)
app.include_router(dashboard_router)


@app.on_event("startup")
def on_startup() -> None:
    expired_links_scheduler.start()
    usage_reset_scheduler.start()


@app.on_event("shutdown")
def on_shutdown() -> None:
    expired_links_scheduler.stop()
    usage_reset_scheduler.stop()


# Short Code Generator (LLLDDLL)
def generate_short_code() -> str:
    letters = string.ascii_uppercase
    digits = string.digits

    return (
        "".join(random.choices(letters, k=3))
        + "".join(random.choices(digits, k=2))
        + "".join(random.choices(letters, k=2))
    )


# Validator to check for duplicate short codes
def generate_unique_short_code(db: Session) -> str:
    while True:
        short_code = generate_short_code()
        existing = db.query(models.ShortURL).filter(
            models.ShortURL.short_code == short_code
        ).first()

        if not existing:
            return short_code


def detect_device_type(user_agent: str) -> str:
    ua = user_agent.lower()
    if "ipad" in ua or "tablet" in ua:
        return "Tablet"
    if "mobile" in ua or "android" in ua or "iphone" in ua:
        return "Mobile"
    if ua:
        return "Desktop"
    return "Unknown"


def validate_custom_alias(custom_alias: str) -> str:
    normalized = custom_alias.strip()
    if normalized.lower() in RESERVED_ALIASES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="custom_alias is reserved and cannot be used",
        )

    if not re.fullmatch(r"[A-Za-z0-9]{4,15}", normalized):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="custom_alias must be alphanumeric and 4-15 characters long",
        )
    return normalized


def normalize_domain(url: str) -> str:
    """Extract a lowercase, protocol-stripped domain from a URL."""
    from urllib.parse import urlparse
    try:
        parsed = urlparse(url)
        host = parsed.hostname or ""
        # Remove www. prefix for consistent matching
        if host.startswith("www."):
            host = host[4:]
        return host.lower().strip()
    except Exception:
        return ""


def check_domain_blacklist(db: Session, url: str) -> None:
    """Raise 403 if the URL's domain is on the blacklist."""
    domain = normalize_domain(url)
    if not domain:
        return
    entry = (
        db.query(models.DomainBlacklist)
        .filter(models.DomainBlacklist.domain == domain)
        .first()
    )
    if entry:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This domain is restricted.",
        )


def is_link_expired(expires_at: datetime | None) -> bool:
    if expires_at is None:
        return False
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc) > expires_at


def get_short_url_case_insensitive(db: Session, short_code: str) -> models.ShortURL | None:
    normalized = short_code.strip().lower()
    return (
        db.query(models.ShortURL)
        .filter(func.lower(models.ShortURL.short_code) == normalized)
        .first()
    )


def can_manage_link(user: models.User, link: models.ShortURL) -> bool:
    return get_user_role(user) == "admin" or link.user_id == user.id


def build_local_redirect_url(short_code: str, source: str | None = None) -> str:
    base_url = f"{LOCAL_BACKEND_BASE_URL}/{short_code}"
    if not source:
        return base_url
    query_string = urlencode({QR_SOURCE_PARAM_KEY: source})
    return f"{base_url}?{query_string}"


def get_qr_asset_paths(short_code: str) -> tuple[Path, Path]:
    normalized = short_code.strip()
    return QR_STATIC_DIR / f"{normalized}.png", QR_STATIC_DIR / f"{normalized}.svg"


def generate_qr_assets(short_code: str) -> str:
    redirect_target = build_local_redirect_url(short_code, source=QR_SOURCE_VALUE)
    png_path, svg_path = get_qr_asset_paths(short_code)

    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(redirect_target)
    qr.make(fit=True)

    png_image = qr.make_image(fill_color="black", back_color="white")
    png_image.save(png_path, format="PNG")

    svg_image = qr.make_image(image_factory=SvgImage)
    with svg_path.open("wb") as svg_file:
        svg_image.save(svg_file)

    return f"qr/{short_code}.png"


def get_or_create_qr_record(db: Session, link: models.ShortURL) -> models.QRCode:
    qr_record = db.query(models.QRCode).filter(models.QRCode.short_url_id == link.id).first()
    # Regenerate assets to keep payload format current (includes QR source marker).
    qr_image_path = generate_qr_assets(link.short_code)

    if qr_record:
        expected_image_path = f"qr/{link.short_code}.png"
        if qr_record.qr_image_path != expected_image_path:
            qr_record.qr_image_path = expected_image_path
            db.commit()
            db.refresh(qr_record)
        return qr_record

    qr_record = models.QRCode(short_url_id=link.id, qr_image_path=qr_image_path)
    db.add(qr_record)
    db.commit()
    db.refresh(qr_record)
    return qr_record


def build_qr_generate_response(short_code: str, qr_id: int) -> QRGenerateResponse:
    return QRGenerateResponse(
        qr_id=qr_id,
        short_code=short_code,
        qr_image_url=f"{LOCAL_BACKEND_BASE_URL}/static/qr/{short_code}.png",
        download_png_url=f"{LOCAL_BACKEND_BASE_URL}/download-qr/{qr_id}?format=png",
        download_svg_url=f"{LOCAL_BACKEND_BASE_URL}/download-qr/{qr_id}?format=svg",
    )

# Home Route
@app.get("/")
def home() -> dict[str, str | bool]:
    return {
        "message": "LinkNest Backend Running",
        "redis_active": redis_cache._client is not None
    }


@app.post("/generate-api-key", response_model=ApiKeyResponse, status_code=status.HTTP_201_CREATED)
def generate_user_api_key(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiKeyResponse:
    sync_and_commit_usage_if_needed(db, current_user)
    ensure_subscription_active(current_user)
    ensure_feature_access(current_user, "api_access")
    raw_api_key = generate_api_key()
    current_user.api_key = hash_api_key(raw_api_key)
    db.commit()
    logger.info("API key generated for user id=%s", current_user.id)
    return ApiKeyResponse(api_key=raw_api_key)


# Create Short URL
@app.post("/create", response_model=ShortURLResponse)
def create_short_url(
    payload: ShortURLCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    _rate_limit: None = Depends(rate_limit_dependency("create")),
) -> ShortURLResponse:
    try:
        user_id = current_user.id
        current_role = get_user_role(current_user)
        if current_role == "free":
            active_links_count = (
                db.query(func.count(models.ShortURL.id))
                .filter(
                    models.ShortURL.user_id == user_id,
                    models.ShortURL.is_deleted.is_(False),
                )
                .scalar()
                or 0
            )
            limit = current_user.link_limit or get_plan_limit("free")
            if int(active_links_count) >= int(limit):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Link limit reached for free plan. Upgrade required.",
                )

        check_domain_blacklist(db, str(payload.original_url))
        short_code = generate_unique_short_code(db)
        requested_expiry = payload.expires_at
        if requested_expiry and is_link_expired(requested_expiry):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="expires_at must be in the future",
            )

        if payload.custom_alias:
            short_code = validate_custom_alias(payload.custom_alias)
            existing_alias = (
                db.query(models.ShortURL)
                .filter(func.lower(models.ShortURL.short_code) == short_code.lower())
                .first()
            )
            if existing_alias:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="custom_alias is already in use",
                )

        resolved_original_url, resolved_expiry = apply_creation_workflows(
            db=db,
            user_id=current_user.id,
            original_url=str(payload.original_url),
            expires_at=requested_expiry,
        )
        if resolved_expiry and is_link_expired(resolved_expiry):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="expires_at must be in the future",
            )

        new_entry = models.ShortURL(
            original_url=resolved_original_url,
            short_code=short_code,
            expires_at=resolved_expiry,
            user_id=user_id,
            custom_alias_used=bool(payload.custom_alias),
        )

        db.add(new_entry)
        db.commit()
        db.refresh(new_entry)
        short_url = str(request.url_for("redirect_url", short_code=short_code))
        redis_cache.set_link_data(
            short_code=new_entry.short_code,
            data={
                "id": new_entry.id,
                "original_url": new_entry.original_url,
                "user_id": new_entry.user_id,
                "is_active": new_entry.is_active,
                "expires_at": new_entry.expires_at,
                "short_code": new_entry.short_code,
            },
            ttl_seconds=calculate_cache_ttl(new_entry.expires_at),
        )
        logger.info("Short URL created code=%s user_id=%s", new_entry.short_code, user_id)

        return ShortURLResponse(
            original_url=new_entry.original_url,
            short_code=new_entry.short_code,
            batch_id=new_entry.batch_id,
            custom_alias_used=new_entry.custom_alias_used,
            click_count=new_entry.click_count,
            user_id=new_entry.user_id,
            expires_at=new_entry.expires_at,
            is_active=new_entry.is_active,
            short_url=short_url,
        )
    except HTTPException:
        raise
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create short URL",
        )


@app.get("/my-links", response_model=list[ShortURLResponse])
def list_user_links(
    request: Request,
    search: str | None = Query(default=None),
    only_active: bool | None = Query(default=None),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ShortURLResponse]:
    query = db.query(models.ShortURL).filter(
        models.ShortURL.user_id == current_user.id,
        models.ShortURL.is_deleted.is_(False),
    )

    if search:
        search_term = f"%{search.lower()}%"
        query = query.filter(
            (models.ShortURL.short_code.ilike(search_term)) |
            (models.ShortURL.original_url.ilike(search_term))
        )

    if only_active is not None:
        query = query.filter(models.ShortURL.is_active == only_active)

    links = query.order_by(models.ShortURL.created_at.desc()).all()

    return [
        ShortURLResponse(
            original_url=link.original_url,
            short_code=link.short_code,
            batch_id=link.batch_id,
            click_count=link.click_count,
            user_id=link.user_id,
            expires_at=link.expires_at,
            is_active=link.is_active,
            short_url=str(
                request.url_for("redirect_url", short_code=link.short_code)
            ),
        )
        for link in links
    ]


@app.patch("/link/{short_code}/toggle", response_model=ToggleLinkResponse)
def toggle_link_status(
    short_code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> ToggleLinkResponse:
    link = get_short_url_case_insensitive(db, short_code)
    if not link or link.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Short URL not found",
        )
    if not can_manage_link(current_user, link):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to manage this link",
        )

    link.is_active = not link.is_active
    if not link.is_active:
        redis_cache.delete_short_code(link.short_code)
    else:
        redis_cache.set_link_data(
            short_code=link.short_code,
            data={
                "id": link.id,
                "original_url": link.original_url,
                "user_id": link.user_id,
                "is_active": link.is_active,
                "expires_at": link.expires_at,
                "short_code": link.short_code,
            },
            ttl_seconds=calculate_cache_ttl(link.expires_at),
        )
    db.commit()
    logger.info("Link toggled code=%s active=%s by_user=%s", link.short_code, link.is_active, current_user.id)
    return ToggleLinkResponse(short_code=link.short_code, is_active=link.is_active)


@app.patch("/link/{short_code}", response_model=ShortURLResponse)
def update_user_link(
    short_code: str,
    payload: ShortURLUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> ShortURLResponse:
    link = get_short_url_case_insensitive(db, short_code)
    if not link or link.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Short URL not found",
        )
    if not can_manage_link(current_user, link):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to manage this link",
        )

    if payload.original_url is not None:
        new_url = str(payload.original_url)
        check_domain_blacklist(db, new_url)
        link.original_url = new_url
        # invalidate cache on URL change
        redis_cache.delete_short_code(link.short_code)

    if payload.is_active is not None:
        link.is_active = payload.is_active
        if not link.is_active:
             redis_cache.delete_short_code(link.short_code)

    if payload.expires_at is not None:
        if is_link_expired(payload.expires_at):
             raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="expires_at must be in the future",
            )
        link.expires_at = payload.expires_at

    db.commit()
    db.refresh(link)

    # Re-sync cache if active
    if link.is_active:
        redis_cache.set_link_data(
            short_code=link.short_code,
            data={
                "id": link.id,
                "original_url": link.original_url,
                "user_id": link.user_id,
                "is_active": link.is_active,
                "expires_at": link.expires_at,
                "short_code": link.short_code,
            },
            ttl_seconds=calculate_cache_ttl(link.expires_at),
        )
    else:
        redis_cache.delete_short_code(link.short_code)

    logger.info("Link updated code=%s user_id=%s", link.short_code, current_user.id)
    return ShortURLResponse(
        original_url=link.original_url,
        short_code=link.short_code,
        batch_id=link.batch_id,
        click_count=link.click_count,
        user_id=link.user_id,
        expires_at=link.expires_at,
        is_active=link.is_active,
        short_url=str(request.url_for("redirect_url", short_code=link.short_code)),
    )


@app.delete("/link/{short_code}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_link(
    short_code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    link = get_short_url_case_insensitive(db, short_code)
    if not link or link.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Short URL not found",
        )
    if not can_manage_link(current_user, link):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to delete this link",
        )

    link.is_deleted = True
    link.deleted_at = datetime.now(timezone.utc)
    redis_cache.delete_short_code(link.short_code)

    db.commit()
    logger.info("Link deleted code=%s by_user_id=%s", short_code, current_user.id)


@app.post("/generate-qr/{short_code}", response_model=QRGenerateResponse)
def generate_qr_for_link(
    short_code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> QRGenerateResponse:
    try:
        link = get_short_url_case_insensitive(db, short_code)
        if not link or link.is_deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Short URL not found",
            )
        if not can_manage_link(current_user, link):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to generate QR for this link",
            )

        qr_record = get_or_create_qr_record(db, link)
        return build_qr_generate_response(link.short_code, qr_record.id)
    except HTTPException:
        raise
    except (OSError, SQLAlchemyError):
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to generate QR code at this time",
        )


@app.get("/download-qr/{qr_id}")
def download_qr_image(
    qr_id: int,
    format: str = Query(default="png"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> FileResponse:
    qr_record = (
        db.query(models.QRCode)
        .options(selectinload(models.QRCode.short_url))
        .filter(models.QRCode.id == qr_id)
        .first()
    )
    if not qr_record or not qr_record.short_url:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="QR code not found",
        )
    if not can_manage_link(current_user, qr_record.short_url):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to download QR for this link",
        )

    requested_format = format.strip().lower()
    if requested_format not in {"png", "svg"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported format. Use png or svg.",
        )

    short_code = qr_record.short_url.short_code
    try:
        png_path, svg_path = get_qr_asset_paths(short_code)
        if not png_path.exists() or not svg_path.exists():
            generate_qr_assets(short_code)

        if requested_format == "png":
            file_path = png_path
            media_type = "image/png"
        else:
            file_path = svg_path
            media_type = "image/svg+xml"
    except OSError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to prepare QR download at this time",
        )

    return FileResponse(
        path=file_path,
        media_type=media_type,
        filename=f"{short_code}.{requested_format}",
    )


@app.get("/qr-analytics/{qr_id}", response_model=QRAnalyticsResponse)
def get_qr_analytics(
    qr_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> QRAnalyticsResponse:
    qr_record = (
        db.query(models.QRCode)
        .options(selectinload(models.QRCode.short_url))
        .filter(models.QRCode.id == qr_id)
        .first()
    )
    if not qr_record or not qr_record.short_url:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="QR code not found",
        )
    if not can_manage_link(current_user, qr_record.short_url):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view QR analytics for this link",
        )

    total_scans = (
        db.query(func.count(models.QRClick.id))
        .filter(models.QRClick.qr_code_id == qr_id)
        .scalar()
        or 0
    )
    recent_scans = (
        db.query(models.QRClick)
        .filter(models.QRClick.qr_code_id == qr_id)
        .order_by(models.QRClick.clicked_at.desc())
        .limit(10)
        .all()
    )

    device_counts = {"mobile": 0, "desktop": 0, "tablet": 0, "unknown": 0}
    all_user_agents = (
        db.query(models.QRClick.user_agent)
        .filter(models.QRClick.qr_code_id == qr_id)
        .all()
    )
    for user_agent, in all_user_agents:
        device_key = detect_device_type(user_agent or "").lower()
        if device_key in device_counts:
            device_counts[device_key] += 1
        else:
            device_counts["unknown"] += 1

    return QRAnalyticsResponse(
        qr_id=qr_record.id,
        short_code=qr_record.short_url.short_code,
        total_scans=int(total_scans),
        last_10_scans=[
            QRScanResponse(
                id=scan.id,
                ip_address=scan.ip_address,
                user_agent=scan.user_agent,
                referrer=scan.referrer,
                device_type=detect_device_type(scan.user_agent or ""),
                clicked_at=scan.clicked_at,
            )
            for scan in recent_scans
        ],
        device_breakdown=DeviceBreakdown(
            mobile=device_counts["mobile"],
            desktop=device_counts["desktop"],
            tablet=device_counts["tablet"],
            unknown=device_counts["unknown"],
        ),
    )


@app.get("/qr/{short_code}", response_class=Response)
def generate_qr_code(
    short_code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> Response:
    link = get_short_url_case_insensitive(db, short_code)
    if not link or link.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Short URL not found",
        )
    if not can_manage_link(current_user, link):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to generate QR for this link",
        )

    try:
        get_or_create_qr_record(db, link)
        png_path, _ = get_qr_asset_paths(link.short_code)
        with png_path.open("rb") as image_file:
            content = image_file.read()
    except (OSError, SQLAlchemyError):
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to generate QR code at this time",
        )

    return Response(
        content=content,
        media_type="image/png",
        headers={
            "Content-Disposition": f'inline; filename="{link.short_code}.png"',
            "Cache-Control": "no-store",
        },
    )


# Redirect route
@app.get("/{short_code}", response_model=None)
def redirect_url(
    short_code: str,
    request: Request,
    db: Session = Depends(get_db),
    _rate_limit: None = Depends(rate_limit_dependency("redirect", ip_only=True)),
) -> object:
    try:
        logger.info("Redirect attempt short_code=%s ip=%s", short_code, get_client_ip(request))
        
        # 1. Try Cache First
        cached_data = redis_cache.get_link_data(short_code)
        url_entry = None
        
        if cached_data:
            global CACHE_HITS
            CACHE_HITS += 1
            # Reconstruct minimal object for downstream logic
            class LinkProxy:
                def __init__(self, d):
                    for k, v in d.items():
                        setattr(self, k, v)
                    if isinstance(self.expires_at, str) and self.expires_at != "None":
                        self.expires_at = datetime.fromisoformat(self.expires_at.replace("Z", "+00:00"))
                    elif self.expires_at == "None":
                        self.expires_at = None

            url_entry = LinkProxy(cached_data)
            logger.info("Cache HIT for short_code=%s", short_code)
        else:
            global CACHE_MISSES
            CACHE_MISSES += 1
            # 2. Fallback to DB
            url_entry = (
                db.query(models.ShortURL)
                .filter(func.lower(models.ShortURL.short_code) == short_code.lower())
                .first()
            )
            if not url_entry or url_entry.is_deleted:
                # Report a potential short-code scan offense
                report_security_event(db, get_client_ip(request), "404_SCAN", severity=2)
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Short URL not found",
                )
            # Seed cache for next time
            redis_cache.set_link_data(
                short_code=url_entry.short_code,
                data={
                    "id": url_entry.id,
                    "original_url": url_entry.original_url,
                    "user_id": url_entry.user_id,
                    "is_active": url_entry.is_active,
                    "expires_at": url_entry.expires_at,
                    "short_code": url_entry.short_code,
                },
                ttl_seconds=calculate_cache_ttl(url_entry.expires_at),
            )
        if not url_entry.is_active:
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="This link has been disabled.",
            )
        if is_link_expired(url_entry.expires_at):
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="Link expired",
            )

        forwarded_ip = get_client_ip(request)
        direct_client_ip = request.client.host if request.client else None
        client_ip = direct_client_ip or forwarded_ip
        user_agent = sanitize_header_value(request.headers.get("user-agent"), max_length=2000) or ""
        referrer = sanitize_header_value(request.headers.get("referer"), max_length=2000)
        device_type, browser_name, os_name = parse_user_agent(user_agent)
        geo_data = get_geo_location(client_ip)

        click_log = models.ClickLog(
            short_code=url_entry.short_code,
            ip_address=(client_ip or "unknown")[:45],
            user_agent=user_agent[:500] if user_agent else "unknown",
            device_type=detect_device_type(user_agent),
        )
        db.add(click_log)
        db.add(
            models.LinkClick(
                short_url_id=url_entry.id,
                ip_address=client_ip[:45] if client_ip else None,
                user_agent=user_agent,
                device_type=device_type,
                browser=browser_name,
                os=os_name,
                referrer=referrer,
                country=geo_data["country"],
                city=geo_data["city"],
                latitude=geo_data["latitude"],
                longitude=geo_data["longitude"],
            )
        )
        qr_source_param = (request.query_params.get(QR_SOURCE_PARAM_KEY) or "").strip().lower()
        is_qr_scan = qr_source_param == QR_SOURCE_VALUE
        qr_code = db.query(models.QRCode).filter(models.QRCode.short_url_id == url_entry.id).first()
        if qr_code and is_qr_scan:
            db.add(
                models.QRClick(
                    qr_code_id=qr_code.id,
                    ip_address=client_ip[:45] if client_ip else None,
                    user_agent=user_agent[:2000] if user_agent else None,
                    referrer=referrer[:2000] if referrer else None,
                )
            )
        db.query(models.ShortURL).filter(models.ShortURL.id == url_entry.id).update(
            {models.ShortURL.click_count: models.ShortURL.click_count + 1},
            synchronize_session=False,
        )
        db.commit()

        hit_click_limit, geo_redirect_target = resolve_redirect_workflow_target(
            db=db,
            link=url_entry,
            request_country=geo_data["country"],
            backend_base_url=str(request.base_url),
        )
        if hit_click_limit:
            if url_entry.is_active:
                url_entry.is_active = False
                redis_cache.delete_short_code(url_entry.short_code)
                db.commit()
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="Link click limit reached",
            )

        if geo_redirect_target:
            logger.info(
                "Geo workflow redirect short_code=%s country=%s target=%s",
                url_entry.short_code,
                geo_data["country"],
                geo_redirect_target,
            )
            return RedirectResponse(
                url=geo_redirect_target,
                status_code=status.HTTP_307_TEMPORARY_REDIRECT,
            )

        if not cached_data:
            # Only set if we didn't just get it from cache (though set is cheap)
            redis_cache.set_link_data(
                short_code=url_entry.short_code,
                data={
                    "id": url_entry.id,
                    "original_url": url_entry.original_url,
                    "user_id": url_entry.user_id,
                    "is_active": url_entry.is_active,
                    "expires_at": url_entry.expires_at,
                    "short_code": url_entry.short_code,
                },
                ttl_seconds=calculate_cache_ttl(url_entry.expires_at),
            )

        logger.info("Redirect success short_code=%s", url_entry.short_code)
        return RedirectResponse(
            url=url_entry.original_url,
            status_code=status.HTTP_307_TEMPORARY_REDIRECT,
        )

    except HTTPException:
        raise
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to redirect URL at this time",
        )


# ---------------------------------------------------------------------------
# Monitoring & Metrics Endpoint
# ---------------------------------------------------------------------------

@app.get("/monitor")
def get_monitor_stats(db: Session = Depends(get_db)):
    """
    Returns system health metrics for operational monitoring.
    Includes link statistics, cache performance, and scheduler status.
    """
    now = datetime.now(timezone.utc)
    total_links = db.query(func.count(models.ShortURL.id)).scalar() or 0
    active_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(
            models.ShortURL.is_active.is_(True),
            models.ShortURL.is_deleted.is_(False),
        )
        .scalar()
        or 0
    )
    expired_pending = (
        db.query(func.count(models.ShortURL.id))
        .filter(
            models.ShortURL.expires_at.is_not(None),
            models.ShortURL.expires_at < now,
            models.ShortURL.is_active.is_(True),
            models.ShortURL.is_deleted.is_(False),
        )
        .scalar()
        or 0
    )
    total_clicks = db.query(func.count(models.LinkClick.id)).scalar() or 0
    total_users = db.query(func.count(models.User.id)).scalar() or 0

    cache_total = CACHE_HITS + CACHE_MISSES
    cache_hit_rate = round((CACHE_HITS / cache_total) * 100, 2) if cache_total > 0 else 0.0

    return {
        "status": "healthy",
        "timestamp": now.isoformat(),
        "links": {
            "total": total_links,
            "active": active_links,
            "expired_pending_cleanup": expired_pending,
        },
        "users": {
            "total": total_users,
        },
        "clicks": {
            "total": total_clicks,
        },
        "cache": {
            "redis_active": redis_cache._client is not None,
            "hits": CACHE_HITS,
            "misses": CACHE_MISSES,
            "hit_rate_percent": cache_hit_rate,
        },
        "scheduler": {
            "expiry_job_running": expired_links_scheduler._thread is not None
            and expired_links_scheduler._thread.is_alive(),
        },
    }
