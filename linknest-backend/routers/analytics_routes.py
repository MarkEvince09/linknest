from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from auth import get_user_role
from dependencies.auth_dependencies import get_current_user_for_api_or_jwt
from database import get_db
from schemas import (
    BrowserDistributionItem,
    CountryDistributionItem,
    DeviceDistributionItem,
    GlobalAnalyticsResponse,
    LinkAnalyticsDetailedResponse,
    OSDistributionItem,
    RecentClickItem,
    TopClickedLinkItem,
)
from rate_limiter import rate_limit_dependency

router = APIRouter(tags=["analytics"])


def _get_short_url_case_insensitive(db: Session, short_code: str) -> models.ShortURL | None:
    normalized = short_code.strip().lower()
    return (
        db.query(models.ShortURL)
        .filter(func.lower(models.ShortURL.short_code) == normalized)
        .first()
    )


@router.get("/analytics/global", response_model=GlobalAnalyticsResponse)
def get_global_analytics(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    _rate_limit: None = Depends(rate_limit_dependency("analytics")),
) -> GlobalAnalyticsResponse:
    current_role = get_user_role(current_user)
    if current_role not in {"pro", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Pro or admin role required",
        )

    total_links = (
        db.query(func.count(models.ShortURL.id))
        .filter(models.ShortURL.is_deleted.is_(False))
        .scalar()
        or 0
    )
    total_clicks = db.query(func.count(models.LinkClick.id)).scalar() or 0

    top_rows = (
        db.query(
            models.ShortURL.short_code,
            models.ShortURL.original_url,
            func.count(models.LinkClick.id).label("clicks"),
        )
        .join(models.LinkClick, models.LinkClick.short_url_id == models.ShortURL.id)
        .filter(models.ShortURL.is_deleted.is_(False))
        .group_by(models.ShortURL.id, models.ShortURL.short_code, models.ShortURL.original_url)
        .order_by(func.count(models.LinkClick.id).desc())
        .limit(5)
        .all()
    )

    return GlobalAnalyticsResponse(
        total_links=int(total_links),
        total_clicks=int(total_clicks),
        top_clicked_links=[
            TopClickedLinkItem(
                short_code=short_code,
                original_url=original_url,
                total_clicks=int(clicks),
            )
            for short_code, original_url, clicks in top_rows
        ],
    )


@router.get("/analytics/{short_code}", response_model=LinkAnalyticsDetailedResponse)
def get_link_analytics(
    short_code: str,
    request: Request,
    response: Response,
    recent_limit: int = Query(default=10, ge=1, le=100),
    recent_offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    _rate_limit: None = Depends(rate_limit_dependency("analytics")),
) -> LinkAnalyticsDetailedResponse:
    url_entry = _get_short_url_case_insensitive(db, short_code)
    if not url_entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Short URL not found",
        )
    if url_entry.is_deleted and get_user_role(current_user) != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required for deleted link analytics",
        )
    is_admin = get_user_role(current_user) == "admin"
    if not is_admin and url_entry.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view analytics for this link",
        )

    total_clicks = (
        db.query(func.count(models.LinkClick.id))
        .filter(models.LinkClick.short_url_id == url_entry.id)
        .scalar()
        or 0
    )
    unique_ips = (
        db.query(func.count(func.distinct(models.LinkClick.ip_address)))
        .filter(
            models.LinkClick.short_url_id == url_entry.id,
            models.LinkClick.ip_address.is_not(None),
        )
        .scalar()
        or 0
    )

    country_rows = (
        db.query(models.LinkClick.country, func.count(models.LinkClick.id))
        .filter(models.LinkClick.short_url_id == url_entry.id)
        .group_by(models.LinkClick.country)
        .order_by(func.count(models.LinkClick.id).desc())
        .all()
    )
    device_rows = (
        db.query(models.LinkClick.device_type, func.count(models.LinkClick.id))
        .filter(models.LinkClick.short_url_id == url_entry.id)
        .group_by(models.LinkClick.device_type)
        .order_by(func.count(models.LinkClick.id).desc())
        .all()
    )
    browser_rows = (
        db.query(models.LinkClick.browser, func.count(models.LinkClick.id))
        .filter(models.LinkClick.short_url_id == url_entry.id)
        .group_by(models.LinkClick.browser)
        .order_by(func.count(models.LinkClick.id).desc())
        .all()
    )
    os_rows = (
        db.query(models.LinkClick.os, func.count(models.LinkClick.id))
        .filter(models.LinkClick.short_url_id == url_entry.id)
        .group_by(models.LinkClick.os)
        .order_by(func.count(models.LinkClick.id).desc())
        .all()
    )
    recent_rows = (
        db.query(models.LinkClick)
        .filter(models.LinkClick.short_url_id == url_entry.id)
        .order_by(models.LinkClick.clicked_at.desc())
        .offset(recent_offset)
        .limit(recent_limit)
        .all()
    )

    return LinkAnalyticsDetailedResponse(
        total_clicks=int(total_clicks),
        unique_ips=int(unique_ips),
        country_distribution=[
            CountryDistributionItem(country=country or "Unknown", count=int(count))
            for country, count in country_rows
        ],
        device_distribution=[
            DeviceDistributionItem(device=device or "unknown", count=int(count))
            for device, count in device_rows
        ],
        browser_distribution=[
            BrowserDistributionItem(browser=browser or "unknown", count=int(count))
            for browser, count in browser_rows
        ],
        os_distribution=[
            OSDistributionItem(os=os_name or "unknown", count=int(count))
            for os_name, count in os_rows
        ],
        recent_clicks=[
            RecentClickItem(
                ip=row.ip_address,
                country=row.country,
                device=row.device_type,
                browser=row.browser,
                referrer=row.referrer,
                clicked_at=row.clicked_at,
            )
            for row in recent_rows
        ],
    )
