from datetime import datetime, timezone
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from auth import get_current_user, get_user_role
from dependencies.auth_dependencies import is_admin_user
from database import get_db
from plans import get_plan_limit
from redis_client import redis_cache
from schemas import (
    AdminLinkResponse,
    AdminOverviewResponse,
    AdminSubscriptionUpdateRequest,
    AdminUserResponse,
    BlacklistDomainRequest,
    BlacklistDomainResponse,
    UpdateUserPlanRequest,
    UpdateUserRoleRequest,
)
from services.logging_config import get_logger
from services.plan_service import get_user_plan
from services.subscription_service import update_user_subscription
from services.usage_service import sync_and_commit_usage_if_needed

router = APIRouter(prefix="/admin", tags=["admin"])
logger = get_logger(__name__)


# ── Auth guard ────────────────────────────────────────────────────────────────

def get_admin_user(current_user: models.User = Depends(get_current_user)) -> models.User:
    if not is_admin_user(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return current_user


def _normalize_domain(raw: str) -> str:
    """Lowercase, strip protocol and www for consistent storage."""
    raw = raw.strip().lower()
    if "://" in raw:
        try:
            raw = urlparse(raw).hostname or raw
        except Exception:
            pass
    if raw.startswith("www."):
        raw = raw[4:]
    return raw.strip("/")


# ── Overview ──────────────────────────────────────────────────────────────────

@router.get("/overview", response_model=AdminOverviewResponse)
def admin_overview(
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_admin_user),
) -> AdminOverviewResponse:
    total_users = db.query(func.count(models.User.id)).scalar() or 0
    total_links = db.query(func.count(models.ShortURL.id)).scalar() or 0
    total_clicks = db.query(func.coalesce(func.sum(models.ShortURL.click_count), 0)).scalar() or 0
    active_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.is_active.is_(True), models.ShortURL.is_deleted.is_(False))
        .scalar() or 0
    )
    disabled_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.is_active.is_(False), models.ShortURL.is_deleted.is_(False))
        .scalar() or 0
    )
    deleted_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.is_deleted.is_(True))
        .scalar() or 0
    )
    blacklisted_domains = db.query(func.count(models.DomainBlacklist.id)).scalar() or 0

    return AdminOverviewResponse(
        total_users=int(total_users),
        total_links=int(total_links),
        total_clicks=int(total_clicks),
        active_links=int(active_links),
        disabled_links=int(disabled_links),
        deleted_links=int(deleted_links),
        blacklisted_domains=int(blacklisted_domains),
    )


# ── User management ───────────────────────────────────────────────────────────

@router.get("/users", response_model=list[AdminUserResponse])
def list_users(
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> list[AdminUserResponse]:
    rows = (
        db.query(models.User, func.count(models.ShortURL.id).label("total_links"))
        .outerjoin(
            models.ShortURL,
            (models.ShortURL.user_id == models.User.id) & (models.ShortURL.is_deleted.is_(False)),
        )
        .group_by(models.User.id)
        .order_by(models.User.created_at.desc())
        .all()
    )

    return [
        AdminUserResponse(
            id=user.id,
            email=user.email,
            username=user.username,
            role=get_user_role(user),
            plan=get_user_plan(user),
            subscription_status=getattr(user, "subscription_status", None),
            plan_type=user.plan_type,
            link_limit=user.link_limit,
            is_admin=user.is_admin,
            total_links=int(total_links or 0),
            created_at=user.created_at,
        )
        for user, total_links in rows
    ]


@router.patch("/user/{user_id}/plan", response_model=AdminUserResponse)
def update_user_plan(
    user_id: int,
    payload: UpdateUserPlanRequest,
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> AdminUserResponse:
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    try:
        normalized_plan = payload.plan_type.lower()
        user.plan_type = normalized_plan
        user.link_limit = get_plan_limit(normalized_plan)
        if normalized_plan == "free":
            update_user_subscription(user, plan="free", subscription_status="active")
            user.role = "free"
            user.is_admin = False
        else:
            update_user_subscription(user, plan="pro", subscription_status="active")
            if user.role != "admin":
                user.role = "pro"
        sync_and_commit_usage_if_needed(db, user)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid plan_type")

    db.commit()
    db.refresh(user)
    logger.info("Admin updated user plan user_id=%s plan=%s", user.id, user.plan_type)

    total_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.user_id == user.id, models.ShortURL.is_deleted.is_(False))
        .scalar()
        or 0
    )

    return AdminUserResponse(
        id=user.id,
        email=user.email,
        username=user.username,
        role=get_user_role(user),
        plan=get_user_plan(user),
        subscription_status=getattr(user, "subscription_status", None),
        plan_type=user.plan_type,
        link_limit=user.link_limit,
        is_admin=user.is_admin,
        total_links=int(total_links),
        created_at=user.created_at,
    )


@router.put("/user/{user_id}/role", response_model=AdminUserResponse)
def update_user_role(
    user_id: int,
    payload: UpdateUserRoleRequest,
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> AdminUserResponse:
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    next_role = payload.role.lower()
    user.role = next_role
    user.is_admin = next_role == "admin"
    if next_role == "free":
        user.plan_type = "free"
        user.link_limit = get_plan_limit("free")
    else:
        user.plan_type = "premium"
        user.link_limit = get_plan_limit("pro")

    db.commit()
    db.refresh(user)
    logger.info("Admin updated user role user_id=%s role=%s", user.id, user.role)

    total_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.user_id == user.id, models.ShortURL.is_deleted.is_(False))
        .scalar()
        or 0
    )

    return AdminUserResponse(
        id=user.id,
        email=user.email,
        username=user.username,
        role=get_user_role(user),
        plan=get_user_plan(user),
        subscription_status=getattr(user, "subscription_status", None),
        plan_type=user.plan_type,
        link_limit=user.link_limit,
        is_admin=user.is_admin,
        total_links=int(total_links),
        created_at=user.created_at,
    )


@router.put("/user/{user_id}/subscription", response_model=AdminUserResponse)
def update_user_subscription_state(
    user_id: int,
    payload: AdminSubscriptionUpdateRequest,
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> AdminUserResponse:
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    update_user_subscription(
        user,
        plan=payload.plan,
        subscription_status=payload.subscription_status,
    )
    db.commit()
    db.refresh(user)

    total_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.user_id == user.id, models.ShortURL.is_deleted.is_(False))
        .scalar()
        or 0
    )

    return AdminUserResponse(
        id=user.id,
        email=user.email,
        username=user.username,
        role=get_user_role(user),
        plan=get_user_plan(user),
        subscription_status=getattr(user, "subscription_status", None),
        plan_type=user.plan_type,
        link_limit=user.link_limit,
        is_admin=user.is_admin,
        total_links=int(total_links),
        created_at=user.created_at,
    )


# ── Link management ───────────────────────────────────────────────────────────

@router.get("/links", response_model=list[AdminLinkResponse])
def list_links(
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
    link_status: str | None = Query(default=None, alias="status"),
    user_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
) -> list[AdminLinkResponse]:
    q = db.query(models.ShortURL, models.User.email).join(
        models.User, models.ShortURL.user_id == models.User.id
    )
    if link_status == "active":
        q = q.filter(models.ShortURL.is_active.is_(True), models.ShortURL.is_deleted.is_(False))
    elif link_status == "disabled":
        q = q.filter(models.ShortURL.is_active.is_(False), models.ShortURL.is_deleted.is_(False))
    elif link_status == "deleted":
        q = q.filter(models.ShortURL.is_deleted.is_(True))
    if user_id:
        q = q.filter(models.ShortURL.user_id == user_id)
    if search:
        q = q.filter(models.ShortURL.short_code.ilike(f"%{search}%"))
    rows = q.order_by(models.ShortURL.id.desc()).all()

    return [
        AdminLinkResponse(
            id=link.id,
            short_code=link.short_code,
            original_url=link.original_url,
            click_count=link.click_count,
            is_active=link.is_active,
            is_deleted=link.is_deleted,
            deleted_at=link.deleted_at,
            user_id=link.user_id,
            owner_email=owner_email,
            expires_at=link.expires_at,
        )
        for link, owner_email in rows
    ]


def _get_link_or_404(db: Session, short_code: str) -> models.ShortURL:
    link = (
        db.query(models.ShortURL)
        .filter(func.lower(models.ShortURL.short_code) == short_code.lower())
        .first()
    )
    if not link:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Short URL not found")
    return link


@router.put("/links/{short_code}/disable")
def disable_link(
    short_code: str,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
) -> dict:
    link = _get_link_or_404(db, short_code)
    if link.is_deleted:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Link is deleted")
    link.is_active = False
    db.commit()
    redis_cache.delete_short_code(link.short_code)
    logger.info("Admin disabled short_code=%s by user_id=%s", link.short_code, admin.id)
    return {"message": "Link disabled successfully"}


@router.put("/links/{short_code}/enable")
def enable_link(
    short_code: str,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
) -> dict:
    link = _get_link_or_404(db, short_code)
    if link.is_deleted:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot enable a deleted link")
    link.is_active = True
    db.commit()
    logger.info("Admin enabled short_code=%s by user_id=%s", link.short_code, admin.id)
    return {"message": "Link enabled successfully"}


@router.put("/links/{short_code}/soft-delete")
def soft_delete_link(
    short_code: str,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
) -> dict:
    link = _get_link_or_404(db, short_code)
    link.is_deleted = True
    link.is_active = False
    link.deleted_at = datetime.now(timezone.utc)
    db.commit()
    redis_cache.delete_short_code(link.short_code)
    logger.info("Admin soft-deleted short_code=%s by user_id=%s", link.short_code, admin.id)
    return {"message": "Link soft deleted successfully"}


# Keep legacy DELETE /admin/link/{short_code} for backward compat (soft delete)
@router.delete("/link/{short_code}")
def soft_delete_link_legacy(
    short_code: str,
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> dict[str, str]:
    link = _get_link_or_404(db, short_code)
    link.is_deleted = True
    link.deleted_at = datetime.now(timezone.utc)
    link.is_active = False
    db.commit()
    redis_cache.delete_short_code(link.short_code)
    logger.info("Admin soft-deleted short_code=%s", link.short_code)
    return {"detail": "Link soft deleted"}


@router.delete("/links/{short_code}")
def hard_delete_link(
    short_code: str,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
) -> dict:
    link = _get_link_or_404(db, short_code)
    db.delete(link)
    db.commit()
    redis_cache.delete_short_code(short_code)
    logger.info("Admin hard-deleted short_code=%s by user_id=%s", short_code, admin.id)
    return {"message": "Link permanently deleted"}


# ── Domain blacklist ──────────────────────────────────────────────────────────

@router.get("/blacklist", response_model=list[BlacklistDomainResponse])
def list_blacklist(
    db: Session = Depends(get_db),
    _admin: models.User = Depends(get_admin_user),
) -> list[BlacklistDomainResponse]:
    return db.query(models.DomainBlacklist).order_by(models.DomainBlacklist.created_at.desc()).all()


@router.post("/blacklist", response_model=BlacklistDomainResponse, status_code=status.HTTP_201_CREATED)
def add_to_blacklist(
    payload: BlacklistDomainRequest,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
) -> models.DomainBlacklist:
    domain = _normalize_domain(payload.domain)
    if not domain:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid domain")
    existing = db.query(models.DomainBlacklist).filter(models.DomainBlacklist.domain == domain).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Domain already blacklisted")
    entry = models.DomainBlacklist(domain=domain, reason=payload.reason, added_by=admin.id)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    logger.info("Admin blacklisted domain=%s by user_id=%s", domain, admin.id)
    return entry


@router.delete("/blacklist/{domain:path}")
def remove_from_blacklist(
    domain: str,
    db: Session = Depends(get_db),
    admin: models.User = Depends(get_admin_user),
) -> dict:
    domain = _normalize_domain(domain)
    entry = db.query(models.DomainBlacklist).filter(models.DomainBlacklist.domain == domain).first()
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Domain not found in blacklist")
    db.delete(entry)
    db.commit()
    logger.info("Admin removed domain=%s from blacklist by user_id=%s", domain, admin.id)
    return {"message": f"Domain '{domain}' removed from blacklist"}



def get_admin_user(current_user: models.User = Depends(get_current_user)) -> models.User:
    if not is_admin_user(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return current_user


@router.get("/users", response_model=list[AdminUserResponse])
def list_users(
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> list[AdminUserResponse]:
    rows = (
        db.query(models.User, func.count(models.ShortURL.id).label("total_links"))
        .outerjoin(
            models.ShortURL,
            (models.ShortURL.user_id == models.User.id) & (models.ShortURL.is_deleted.is_(False)),
        )
        .group_by(models.User.id)
        .order_by(models.User.created_at.desc())
        .all()
    )

    return [
        AdminUserResponse(
            id=user.id,
            email=user.email,
            username=user.username,
            role=get_user_role(user),
            plan=get_user_plan(user),
            subscription_status=getattr(user, "subscription_status", None),
            plan_type=user.plan_type,
            link_limit=user.link_limit,
            is_admin=user.is_admin,
            total_links=int(total_links or 0),
            created_at=user.created_at,
        )
        for user, total_links in rows
    ]


@router.get("/links", response_model=list[AdminLinkResponse])
def list_links(
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> list[AdminLinkResponse]:
    rows = (
        db.query(models.ShortURL, models.User.email)
        .join(models.User, models.ShortURL.user_id == models.User.id)
        .order_by(models.ShortURL.id.desc())
        .all()
    )

    return [
        AdminLinkResponse(
            id=link.id,
            short_code=link.short_code,
            original_url=link.original_url,
            click_count=link.click_count,
            is_active=link.is_active,
            is_deleted=link.is_deleted,
            deleted_at=link.deleted_at,
            user_id=link.user_id,
            owner_email=owner_email,
            expires_at=link.expires_at,
        )
        for link, owner_email in rows
    ]


@router.patch("/user/{user_id}/plan", response_model=AdminUserResponse)
def update_user_plan(
    user_id: int,
    payload: UpdateUserPlanRequest,
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> AdminUserResponse:
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    try:
        normalized_plan = payload.plan_type.lower()
        user.plan_type = normalized_plan
        user.link_limit = get_plan_limit(normalized_plan)
        if normalized_plan == "free":
            update_user_subscription(user, plan="free", subscription_status="active")
            user.role = "free"
            user.is_admin = False
        else:
            update_user_subscription(user, plan="pro", subscription_status="active")
            if user.role != "admin":
                user.role = "pro"
        sync_and_commit_usage_if_needed(db, user)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid plan_type")

    db.commit()
    db.refresh(user)
    logger.info("Admin updated user plan user_id=%s plan=%s", user.id, user.plan_type)

    total_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.user_id == user.id, models.ShortURL.is_deleted.is_(False))
        .scalar()
        or 0
    )

    return AdminUserResponse(
        id=user.id,
        email=user.email,
        username=user.username,
        role=get_user_role(user),
        plan=get_user_plan(user),
        subscription_status=getattr(user, "subscription_status", None),
        plan_type=user.plan_type,
        link_limit=user.link_limit,
        is_admin=user.is_admin,
        total_links=int(total_links),
        created_at=user.created_at,
    )


@router.delete("/link/{short_code}")
def soft_delete_link(
    short_code: str,
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> dict[str, str]:
    link = (
        db.query(models.ShortURL)
        .filter(func.lower(models.ShortURL.short_code) == short_code.lower())
        .first()
    )
    if not link:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Short URL not found")

    link.is_deleted = True
    link.deleted_at = datetime.now(timezone.utc)
    link.is_active = False
    db.commit()
    redis_cache.delete_short_code(link.short_code)
    logger.info("Admin soft-deleted short_code=%s", link.short_code)

    return {"detail": "Link soft deleted"}


@router.put("/user/{user_id}/role", response_model=AdminUserResponse)
def update_user_role(
    user_id: int,
    payload: UpdateUserRoleRequest,
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> AdminUserResponse:
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    next_role = payload.role.lower()
    user.role = next_role
    user.is_admin = next_role == "admin"
    if next_role == "free":
        user.plan_type = "free"
        user.link_limit = get_plan_limit("free")
    else:
        user.plan_type = "premium"
        user.link_limit = get_plan_limit("pro")

    db.commit()
    db.refresh(user)
    logger.info("Admin updated user role user_id=%s role=%s", user.id, user.role)

    total_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.user_id == user.id, models.ShortURL.is_deleted.is_(False))
        .scalar()
        or 0
    )

    return AdminUserResponse(
        id=user.id,
        email=user.email,
        username=user.username,
        role=get_user_role(user),
        plan=get_user_plan(user),
        subscription_status=getattr(user, "subscription_status", None),
        plan_type=user.plan_type,
        link_limit=user.link_limit,
        is_admin=user.is_admin,
        total_links=int(total_links),
        created_at=user.created_at,
    )


@router.put("/user/{user_id}/subscription", response_model=AdminUserResponse)
def update_user_subscription_state(
    user_id: int,
    payload: AdminSubscriptionUpdateRequest,
    db: Session = Depends(get_db),
    _admin_user: models.User = Depends(get_admin_user),
) -> AdminUserResponse:
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    update_user_subscription(
        user,
        plan=payload.plan,
        subscription_status=payload.subscription_status,
    )
    db.commit()
    db.refresh(user)

    total_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.user_id == user.id, models.ShortURL.is_deleted.is_(False))
        .scalar()
        or 0
    )

    return AdminUserResponse(
        id=user.id,
        email=user.email,
        username=user.username,
        role=get_user_role(user),
        plan=get_user_plan(user),
        subscription_status=getattr(user, "subscription_status", None),
        plan_type=user.plan_type,
        link_limit=user.link_limit,
        is_admin=user.is_admin,
        total_links=int(total_links),
        created_at=user.created_at,
    )
