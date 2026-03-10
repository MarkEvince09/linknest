from __future__ import annotations
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from auth import get_user_role
from dependencies.auth_dependencies import get_current_user_for_api_or_jwt
from database import get_db
from schemas import UserDashboardStats, RecentClickItem, ShortURLResponse
from plans import get_plan_limit

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/stats", response_model=UserDashboardStats)
def get_dashboard_stats(
    request: Request,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt)
) -> UserDashboardStats:
    user_id = current_user.id
    
    # Links stats
    total_links = db.query(func.count(models.ShortURL.id)).filter(models.ShortURL.user_id == user_id, models.ShortURL.is_deleted == False).scalar() or 0
    active_links = db.query(func.count(models.ShortURL.id)).filter(models.ShortURL.user_id == user_id, models.ShortURL.is_deleted == False, models.ShortURL.is_active == True).scalar() or 0
    
    # Click stats
    total_clicks = db.query(func.sum(models.ShortURL.click_count)).filter(models.ShortURL.user_id == user_id, models.ShortURL.is_deleted == False).scalar() or 0
    
    now = datetime.now(timezone.utc)
    day_ago = now - timedelta(days=1)
    week_ago = now - timedelta(days=7)
    
    clicks_last_24h = db.query(func.count(models.LinkClick.id)).join(models.ShortURL).filter(
        models.ShortURL.user_id == user_id,
        models.LinkClick.clicked_at >= day_ago
    ).scalar() or 0
    
    clicks_last_7d = db.query(func.count(models.LinkClick.id)).join(models.ShortURL).filter(
        models.ShortURL.user_id == user_id,
        models.LinkClick.clicked_at >= week_ago
    ).scalar() or 0
    
    # Recent activity
    recent_clicks = (
        db.query(models.LinkClick)
        .join(models.ShortURL)
        .filter(models.ShortURL.user_id == user_id)
        .order_by(models.LinkClick.clicked_at.desc())
        .limit(5)
        .all()
    )
    
    # Top 5 links by click count
    top_links_db = (
        db.query(models.ShortURL)
        .filter(models.ShortURL.user_id == user_id, models.ShortURL.is_deleted == False)
        .order_by(models.ShortURL.click_count.desc())
        .limit(5)
        .all()
    )
    
    # Format responses
    recent_activity = [
        RecentClickItem(
            ip=click.ip_address,
            country=click.country,
            device=click.device_type,
            browser=click.browser,
            referrer=click.referrer,
            clicked_at=click.clicked_at
        ) for click in recent_clicks
    ]
    
    top_links = [
        ShortURLResponse(
            original_url=link.original_url,
            short_code=link.short_code,
            batch_id=link.batch_id,
            click_count=link.click_count,
            user_id=link.user_id,
            expires_at=link.expires_at,
            is_active=link.is_active,
            short_url=str(request.url_for("redirect_url", short_code=link.short_code))
        ) for link in top_links_db
    ]
    
    plan = current_user.plan or "free"
    links_limit = current_user.link_limit or get_plan_limit(plan)
    
    return UserDashboardStats(
        total_links=total_links,
        active_links=active_links,
        total_clicks=total_clicks,
        clicks_last_24h=clicks_last_24h,
        clicks_last_7d=clicks_last_7d,
        links_limit=links_limit,
        links_used=total_links,
        plan=plan,
        recent_activity=recent_activity,
        top_links=top_links
    )
