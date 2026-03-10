from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from services.plan_service import get_plan_config, get_user_plan


def _utc_today(reference: datetime | None = None) -> date:
    now = reference or datetime.now(timezone.utc)
    return now.date()


def _last_reset_date(user: Any) -> date | None:
    value = getattr(user, "api_last_reset_date", None)
    if isinstance(value, datetime):
        return value.date()
    return value


def reset_usage_if_needed(db: Session, user: Any, *, reference: datetime | None = None) -> bool:
    today = _utc_today(reference)
    last_reset = _last_reset_date(user)
    changed = False

    if last_reset is None:
        user.api_last_reset_date = today
        user.api_calls_today = 0
        changed = True
        return changed

    if last_reset != today:
        user.api_calls_today = 0
        changed = True

    if last_reset.month != today.month or last_reset.year != today.year:
        user.monthly_link_count = 0
        user.monthly_alias_count = 0
        changed = True

    if changed:
        user.api_last_reset_date = today
    return changed


def sync_and_commit_usage_if_needed(db: Session, user: Any) -> None:
    if reset_usage_if_needed(db, user):
        db.commit()
        db.refresh(user)


def increment_link_usage(user: Any, amount: int = 1) -> None:
    user.monthly_link_count = int(getattr(user, "monthly_link_count", 0) or 0) + int(amount)


def increment_alias_usage(user: Any, amount: int = 1) -> None:
    user.monthly_alias_count = int(getattr(user, "monthly_alias_count", 0) or 0) + int(amount)


def increment_api_usage(user: Any, amount: int = 1) -> None:
    user.api_calls_today = int(getattr(user, "api_calls_today", 0) or 0) + int(amount)


def usage_payload(user: Any) -> dict[str, Any]:
    plan = get_user_plan(user)
    config = get_plan_config(plan)
    return {
        "plan": plan,
        "subscription_status": getattr(user, "subscription_status", "active"),
        "usage": {
            "monthly_links_used": int(getattr(user, "monthly_link_count", 0) or 0),
            "monthly_alias_used": int(getattr(user, "monthly_alias_count", 0) or 0),
            "api_calls_today": int(getattr(user, "api_calls_today", 0) or 0),
        },
        "limits": {
            "monthly_links_limit": config.get("max_links_per_month"),
            "monthly_alias_limit": config.get("max_custom_alias_per_month"),
            "api_calls_daily_limit": config.get("api_calls_per_day"),
            "team_members_limit": config.get("team_members"),
            "custom_domains_limit": config.get("custom_domains"),
        },
        "features": {
            key: value
            for key, value in config.items()
            if key not in {"price_usd", "max_links_per_month", "max_custom_alias_per_month", "api_calls_per_day", "team_members", "custom_domains"}
        },
    }


def reset_usage_for_all_users(db: Session, *, reference: datetime | None = None) -> int:
    from models import User

    users = db.query(User).all()
    changed_count = 0
    for user in users:
        if reset_usage_if_needed(db, user, reference=reference):
            changed_count += 1

    if changed_count:
        db.commit()
    return changed_count


def default_usage_values() -> dict[str, Any]:
    return {
        "subscription_status": "active",
        "monthly_link_count": 0,
        "monthly_alias_count": 0,
        "api_calls_today": 0,
        "api_last_reset_date": _utc_today(),
        "plan": "free",
    }
