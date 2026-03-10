from __future__ import annotations

import csv
import random
import re
import string
from datetime import datetime, timezone
from io import StringIO
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile, status
from pydantic import AnyHttpUrl, TypeAdapter, ValidationError
from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

import models
from auth import get_user_role
from dependencies.auth_dependencies import get_current_user_for_api_or_jwt
from database import get_db
from plans import get_plan_limit
from redis_client import calculate_cache_ttl, redis_cache
from schemas import (
    BulkCreateRequest,
    BulkCreateResponse,
    BulkCreatedItem,
    BulkFailedItem,
)
from services.workflow_service import apply_creation_workflows
from services.logging_config import get_logger
from rate_limiter import rate_limit_dependency

logger = get_logger(__name__)

router = APIRouter(prefix="/links/bulk", tags=["bulk-links"])

_URL_ADAPTER = TypeAdapter(AnyHttpUrl)
_RESERVED_ALIASES = {"admin", "api", "docs", "redoc", "openapi.json"}


def _generate_short_code() -> str:
    letters = string.ascii_uppercase
    digits = string.digits
    return (
        "".join(random.choices(letters, k=3))
        + "".join(random.choices(digits, k=2))
        + "".join(random.choices(letters, k=2))
    )


def _generate_unique_short_code(db: Session) -> str:
    while True:
        short_code = _generate_short_code()
        exists = db.query(models.ShortURL.id).filter(models.ShortURL.short_code == short_code).first()
        if not exists:
            return short_code


def _validate_custom_alias(custom_alias: str) -> str:
    alias = custom_alias.strip()
    if alias.lower() in _RESERVED_ALIASES:
        raise ValueError("custom_alias is reserved and cannot be used")
    if not re.fullmatch(r"[A-Za-z0-9]{4,15}", alias):
        raise ValueError("custom_alias must be alphanumeric and 4-15 characters long")
    return alias


def _parse_expiry(raw_value: Any) -> datetime | None:
    if raw_value in (None, "", "null"):
        return None
    if isinstance(raw_value, datetime):
        value = raw_value
    else:
        text_value = str(raw_value).strip()
        if not text_value:
            return None
        try:
            if len(text_value) == 10 and text_value.count("-") == 2:
                value = datetime.fromisoformat(f"{text_value}T23:59:59")
            else:
                value = datetime.fromisoformat(text_value.replace("Z", "+00:00"))
        except ValueError as exc:
            raise ValueError("Invalid expiry date format") from exc

    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    if value <= datetime.now(timezone.utc):
        raise ValueError("expiry_date must be in the future")
    return value


def _validate_original_url(value: str) -> str:
    raw = (value or "").strip()
    if not raw:
        raise ValueError("original_url is required")
    try:
        parsed = _URL_ADAPTER.validate_python(raw)
    except ValidationError as exc:
        raise ValueError("original_url is not a valid URL") from exc
    return str(parsed)


def _enforce_batch_size(role: str, total_items: int) -> None:
    if role == "free" and total_items > 5:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Free users can create at most 5 links per bulk batch",
        )
    if role == "pro" and total_items > 100:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Pro users can create at most 100 links per bulk batch",
        )


def _process_bulk(
    request: Request,
    db: Session,
    current_user: models.User,
    links: list[dict[str, Any]],
) -> BulkCreateResponse:
    role = get_user_role(current_user)
    _enforce_batch_size(role, len(links))

    batch_id = uuid4().hex[:16]
    created: list[BulkCreatedItem] = []
    failed: list[BulkFailedItem] = []
    seen_aliases: set[str] = set()

    free_remaining = None
    if role == "free":
        active_count = (
            db.query(func.count(models.ShortURL.id))
            .filter(
                models.ShortURL.user_id == current_user.id,
                models.ShortURL.is_deleted.is_(False),
            )
            .scalar()
            or 0
        )
        free_limit = current_user.link_limit or get_plan_limit("free")
        free_remaining = max(0, int(free_limit) - int(active_count))

    for link_payload in links:
        original_url_input = (link_payload.get("original_url") or "").strip()
        if free_remaining is not None and len(created) >= free_remaining:
            failed.append(BulkFailedItem(original_url=original_url_input or None, error="Free plan link limit reached"))
            continue

        try:
            original_url = _validate_original_url(original_url_input)
            expires_at = _parse_expiry(link_payload.get("expires_at") or link_payload.get("expiry_date"))
            original_url, expires_at = apply_creation_workflows(
                db=db,
                user_id=current_user.id,
                original_url=original_url,
                expires_at=expires_at,
            )

            # Domain blacklist check
            from urllib.parse import urlparse as _urlparse
            _host = (_urlparse(original_url).hostname or "").lower()
            if _host.startswith("www."):
                _host = _host[4:]
            if _host:
                _bl = db.query(models.DomainBlacklist).filter(models.DomainBlacklist.domain == _host).first()
                if _bl:
                    raise ValueError("This domain is restricted.")

            custom_alias_raw = link_payload.get("custom_alias")
            if custom_alias_raw:
                short_code = _validate_custom_alias(str(custom_alias_raw))
                if short_code.lower() in seen_aliases:
                    raise ValueError("custom_alias is duplicated in this batch")
                existing_alias = (
                    db.query(models.ShortURL.id)
                    .filter(func.lower(models.ShortURL.short_code) == short_code.lower())
                    .first()
                )
                if existing_alias:
                    raise ValueError("custom_alias is already in use")
                seen_aliases.add(short_code.lower())
            else:
                short_code = _generate_unique_short_code(db)

            new_link = models.ShortURL(
                original_url=original_url,
                short_code=short_code,
                expires_at=expires_at,
                user_id=current_user.id,
                batch_id=batch_id,
            )
            db.add(new_link)
            db.commit()
            db.refresh(new_link)

            redis_cache.set_original_url(
                short_code=new_link.short_code,
                original_url=new_link.original_url,
                ttl_seconds=calculate_cache_ttl(new_link.expires_at),
            )

            created.append(
                BulkCreatedItem(
                    original_url=new_link.original_url,
                    short_code=new_link.short_code,
                    short_url=str(request.url_for("redirect_url", short_code=new_link.short_code)),
                )
            )
        except ValueError as exc:
            db.rollback()
            failed.append(BulkFailedItem(original_url=original_url_input or None, error=str(exc)))
        except SQLAlchemyError:
            db.rollback()
            failed.append(
                BulkFailedItem(
                    original_url=original_url_input or None,
                    error="Database error while creating this link",
                )
            )

    return BulkCreateResponse(batch_id=batch_id, created=created, failed=failed)


@router.post("", response_model=BulkCreateResponse)
def create_bulk_links(
    payload: BulkCreateRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    _rate_limit: None = Depends(rate_limit_dependency("bulk_create")),
) -> BulkCreateResponse:
    if not payload.links:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No links provided")
    link_payloads = [item.model_dump() for item in payload.links]
    return _process_bulk(request=request, db=db, current_user=current_user, links=link_payloads)


@router.post("/upload", response_model=BulkCreateResponse)
async def upload_bulk_links_csv(
    request: Request,
    response: Response,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    _rate_limit: None = Depends(rate_limit_dependency("bulk_upload")),
) -> BulkCreateResponse:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CSV file is required")
    raw_content = await file.read()
    if not raw_content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CSV file is empty")

    try:
        decoded = raw_content.decode("utf-8-sig", errors="ignore")
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unable to decode CSV file")

    reader = csv.DictReader(StringIO(decoded))
    if not reader.fieldnames or "original_url" not in [field.strip() for field in reader.fieldnames]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid CSV format. Required column: original_url",
        )

    rows: list[dict[str, Any]] = []
    for row in reader:
        if row is None:
            continue
        rows.append(
            {
                "original_url": (row.get("original_url") or "").strip(),
                "custom_alias": (row.get("custom_alias") or "").strip() or None,
                "expiry_date": (row.get("expiry_date") or "").strip() or None,
            }
        )

    if not rows:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CSV has no data rows")

    return _process_bulk(request=request, db=db, current_user=current_user, links=rows)
