from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from config.plan_config import ACTIVE_SUBSCRIPTION_STATES, DEFAULT_PLAN, PLAN_CONFIG


PLAN_ORDER = ["free", "starter", "pro", "business"]
UPGRADE_HINTS = {
    "custom_alias": "Upgrade to Starter or above to enable custom aliases.",
    "bulk_upload": "Upgrade to Pro to unlock bulk upload.",
    "api_access": "Upgrade to Starter or above to unlock API access.",
    "scheduling": "Upgrade to Pro to schedule links.",
    "redirect_rules": "Upgrade to Pro to use redirect rules.",
    "team_members": "Upgrade to Pro for team collaboration.",
    "analytics_full": "Upgrade to Pro for full analytics.",
}


@dataclass
class PlanValidationError(Exception):
    error_code: str
    message: str
    upgrade_suggestion: str
    status_code: int = 403


def raise_plan_error(
    error_code: str,
    message: str,
    upgrade_suggestion: str,
    *,
    status_code: int = 403,
) -> None:
    raise PlanValidationError(
        error_code=error_code,
        message=message,
        upgrade_suggestion=upgrade_suggestion,
        status_code=status_code,
    )


def normalize_plan_name(plan: str | None) -> str:
    candidate = (plan or "").strip().lower()
    if candidate in PLAN_CONFIG:
        return candidate
    if candidate == "premium":
        return "pro"
    if candidate == "admin":
        return "business"
    return DEFAULT_PLAN


def get_user_plan(user: Any) -> str:
    explicit_plan = normalize_plan_name(getattr(user, "plan", None))
    if explicit_plan in PLAN_CONFIG:
        return explicit_plan

    role = normalize_plan_name(getattr(user, "role", None))
    if role in {"pro", "business"}:
        return role

    legacy_plan = normalize_plan_name(getattr(user, "plan_type", None))
    if legacy_plan in PLAN_CONFIG:
        return legacy_plan
    return DEFAULT_PLAN


def get_plan_config(plan: str | None) -> dict[str, Any]:
    normalized = normalize_plan_name(plan)
    return PLAN_CONFIG.get(normalized, PLAN_CONFIG[DEFAULT_PLAN])


def is_unlimited(value: Any) -> bool:
    return value is None


def ensure_subscription_active(user: Any) -> None:
    state = (getattr(user, "subscription_status", None) or "active").strip().lower()
    if state not in ACTIVE_SUBSCRIPTION_STATES:
        raise_plan_error(
            "SUBSCRIPTION_INACTIVE",
            "Your subscription is not active.",
            "Reactivate your subscription to continue using protected features.",
            status_code=403,
        )


def ensure_feature_access(user: Any, feature_key: str) -> None:
    plan = get_user_plan(user)
    value = get_plan_config(plan).get(feature_key)
    if isinstance(value, bool):
        if value:
            return
    elif isinstance(value, (int, float)):
        if value > 0:
            return
    elif value:
        return

    raise_plan_error(
        "FEATURE_NOT_AVAILABLE",
        f"Feature '{feature_key}' is not available on your current plan.",
        UPGRADE_HINTS.get(feature_key, "Upgrade your plan to unlock this feature."),
    )


def ensure_limit(
    *,
    current_value: int,
    additional: int,
    limit_value: int | None,
    error_code: str,
    message: str,
    upgrade_suggestion: str,
) -> None:
    if is_unlimited(limit_value):
        return
    if int(current_value) + int(additional) > int(limit_value):
        raise_plan_error(error_code, message, upgrade_suggestion)


def ensure_link_quota(user: Any, additional: int = 1) -> None:
    plan = get_user_plan(user)
    config = get_plan_config(plan)
    ensure_limit(
        current_value=int(getattr(user, "monthly_link_count", 0) or 0),
        additional=additional,
        limit_value=config.get("max_links_per_month"),
        error_code="PLAN_LIMIT_REACHED",
        message="You have reached your monthly link limit.",
        upgrade_suggestion="Upgrade to Pro to increase your monthly link quota.",
    )


def ensure_alias_quota(user: Any, additional: int = 1) -> None:
    plan = get_user_plan(user)
    config = get_plan_config(plan)
    if not config.get("allow_custom_alias", False):
        raise_plan_error(
            "FEATURE_NOT_AVAILABLE",
            "Custom alias is not available on your current plan.",
            UPGRADE_HINTS["custom_alias"],
        )

    ensure_limit(
        current_value=int(getattr(user, "monthly_alias_count", 0) or 0),
        additional=additional,
        limit_value=config.get("max_custom_alias_per_month"),
        error_code="PLAN_LIMIT_REACHED",
        message="You have reached your monthly custom alias limit.",
        upgrade_suggestion="Upgrade to Pro for unlimited custom aliases.",
    )


def ensure_api_quota(user: Any, additional: int = 1) -> None:
    plan = get_user_plan(user)
    config = get_plan_config(plan)
    if not config.get("api_access", False):
        raise_plan_error(
            "FEATURE_NOT_AVAILABLE",
            "API access is not available on your current plan.",
            UPGRADE_HINTS["api_access"],
        )

    ensure_limit(
        current_value=int(getattr(user, "api_calls_today", 0) or 0),
        additional=additional,
        limit_value=config.get("api_calls_per_day"),
        error_code="PLAN_LIMIT_REACHED",
        message="You have reached your daily API call limit.",
        upgrade_suggestion="Upgrade to Pro for higher API throughput.",
    )


def get_plan_rank(plan: str) -> int:
    normalized = normalize_plan_name(plan)
    try:
        return PLAN_ORDER.index(normalized)
    except ValueError:
        return 0


def plan_at_least(user: Any, required_plan: str) -> bool:
    return get_plan_rank(get_user_plan(user)) >= get_plan_rank(required_plan)


def filter_analytics_payload_for_plan(
    plan: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    normalized = normalize_plan_name(plan)
    if normalized == "free":
        return {
            "total_clicks": int(payload.get("total_clicks", 0)),
            "unique_ips": None,
            "country_distribution": [],
            "device_distribution": [],
            "browser_distribution": [],
            "os_distribution": [],
            "recent_clicks": [],
            "advanced_breakdown": None,
        }
    if normalized == "starter":
        return {
            "total_clicks": int(payload.get("total_clicks", 0)),
            "unique_ips": int(payload.get("unique_ips", 0)),
            "country_distribution": payload.get("country_distribution", []),
            "device_distribution": payload.get("device_distribution", []),
            "browser_distribution": [],
            "os_distribution": [],
            "recent_clicks": [],
            "advanced_breakdown": None,
        }
    if normalized == "business":
        result = payload.copy()
        if "advanced_breakdown" not in result:
            result["advanced_breakdown"] = {}
        return result
    return payload


def sanitize_plan_for_storage(plan: str) -> str:
    normalized = normalize_plan_name(plan)
    if normalized not in PLAN_CONFIG:
        raise ValueError("Invalid plan")
    return normalized

