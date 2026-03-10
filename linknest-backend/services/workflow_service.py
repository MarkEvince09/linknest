from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from fastapi import HTTPException, status
from pydantic import AnyHttpUrl, TypeAdapter, ValidationError
from sqlalchemy import func
from sqlalchemy.orm import Session

import models

VALID_RULE_TYPES = {"auto_expiry", "click_limit", "geo_redirect", "utm_append"}
_URL_ADAPTER = TypeAdapter(AnyHttpUrl)


def _as_non_empty_string(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def validate_workflow_config(rule_type: str, rule_config: dict[str, Any] | None) -> dict[str, Any]:
    normalized_type = (rule_type or "").strip().lower()
    if normalized_type not in VALID_RULE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported rule_type: {rule_type}",
        )

    config = rule_config or {}
    if not isinstance(config, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="rule_config must be a JSON object",
        )

    if normalized_type == "auto_expiry":
        raw_days = config.get("days")
        try:
            days = int(raw_days)
        except (TypeError, ValueError):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="auto_expiry requires integer days")
        if days <= 0 or days > 3650:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="days must be between 1 and 3650")
        return {"days": days}

    if normalized_type == "click_limit":
        raw_max_clicks = config.get("max_clicks")
        try:
            max_clicks = int(raw_max_clicks)
        except (TypeError, ValueError):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="click_limit requires integer max_clicks")
        if max_clicks <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="max_clicks must be > 0")
        return {"max_clicks": max_clicks}

    if normalized_type == "geo_redirect":
        country = _as_non_empty_string(config.get("country"))
        redirect_url = _as_non_empty_string(config.get("redirect_url"))
        if not country or not redirect_url:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="geo_redirect requires country and redirect_url",
            )
        try:
            _URL_ADAPTER.validate_python(redirect_url)
        except ValidationError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="geo_redirect.redirect_url must be valid")
        return {"country": country, "redirect_url": redirect_url}

    # utm_append
    utm_params = config.get("utm_params")
    if isinstance(utm_params, dict):
        sanitized = {
            str(key): str(value)
            for key, value in utm_params.items()
            if _as_non_empty_string(key) and _as_non_empty_string(value)
        }
    else:
        candidate_keys = {"utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"}
        sanitized = {
            key: str(config[key])
            for key in candidate_keys
            if key in config and _as_non_empty_string(config.get(key))
        }
    if not sanitized:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="utm_append requires utm_params or at least one utm_* field",
        )
    return {"utm_params": sanitized}


def get_active_workflows(db: Session, user_id: int | None) -> list[models.Workflow]:
    if user_id is None:
        return []
    return (
        db.query(models.Workflow)
        .filter(
            models.Workflow.user_id == user_id,
            models.Workflow.is_active.is_(True),
        )
        .order_by(models.Workflow.id.asc())
        .all()
    )


def apply_creation_workflows(
    db: Session,
    user_id: int | None,
    original_url: str,
    expires_at: datetime | None,
) -> tuple[str, datetime | None]:
    workflows = get_active_workflows(db, user_id)
    transformed_url = original_url
    transformed_expiry = expires_at

    for workflow in workflows:
        if workflow.rule_type == "auto_expiry" and transformed_expiry is None:
            days = int((workflow.rule_config or {}).get("days", 0))
            if days > 0:
                transformed_expiry = datetime.now(timezone.utc) + timedelta(days=days)
        elif workflow.rule_type == "utm_append":
            transformed_url = append_utm_params(transformed_url, (workflow.rule_config or {}).get("utm_params") or {})

    return transformed_url, transformed_expiry


def append_utm_params(original_url: str, utm_params: dict[str, Any]) -> str:
    if not utm_params:
        return original_url

    parsed = urlparse(original_url)
    existing_query = parse_qs(parsed.query, keep_blank_values=False)
    for key, value in utm_params.items():
        clean_key = _as_non_empty_string(key)
        clean_value = _as_non_empty_string(value)
        if not clean_key or not clean_value:
            continue
        if clean_key not in existing_query:
            existing_query[clean_key] = [clean_value]

    merged_query = urlencode(existing_query, doseq=True)
    return urlunparse((parsed.scheme, parsed.netloc, parsed.path, parsed.params, merged_query, parsed.fragment))


def resolve_redirect_workflow_target(
    db: Session,
    link: models.ShortURL,
    request_country: str | None,
    backend_base_url: str,
) -> tuple[bool, str | None]:
    workflows = get_active_workflows(db, link.user_id)
    if not workflows:
        return False, None

    click_limit: int | None = None
    geo_override_url: str | None = None

    for workflow in workflows:
        config = workflow.rule_config or {}
        if workflow.rule_type == "click_limit":
            try:
                candidate_limit = int(config.get("max_clicks"))
            except (TypeError, ValueError):
                continue
            if candidate_limit > 0:
                click_limit = candidate_limit if click_limit is None else min(click_limit, candidate_limit)
        elif workflow.rule_type == "geo_redirect":
            configured_country = _as_non_empty_string(config.get("country"))
            configured_url = _as_non_empty_string(config.get("redirect_url"))
            if (
                request_country
                and configured_country
                and configured_url
                and request_country.strip().lower() == configured_country.lower()
                and not is_redirect_loop(configured_url, link.short_code, backend_base_url)
            ):
                geo_override_url = configured_url
                break

    hit_click_limit = False
    if click_limit is not None:
        total_clicks = (
            db.query(func.count(models.LinkClick.id))
            .filter(models.LinkClick.short_url_id == link.id)
            .scalar()
            or 0
        )
        hit_click_limit = int(total_clicks) > int(click_limit)

    return hit_click_limit, geo_override_url


def is_redirect_loop(target_url: str, short_code: str, backend_base_url: str) -> bool:
    parsed_target = urlparse(target_url)
    if parsed_target.scheme not in {"http", "https"} or not parsed_target.netloc:
        return True

    parsed_backend = urlparse(backend_base_url)
    same_host = parsed_target.netloc.lower() == parsed_backend.netloc.lower()
    path_code = parsed_target.path.strip("/").lower()
    return same_host and path_code == short_code.strip().lower()
