from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

import models
from auth import get_current_user_optional, get_user_role, has_role_or_above
from database import get_db
from services.api_key_service import hash_api_key
from services.logging_config import get_logger
from services.plan_service import ensure_api_quota, ensure_subscription_active
from services.usage_service import increment_api_usage, sync_and_commit_usage_if_needed

logger = get_logger(__name__)


def get_current_user_from_api_key(
    x_api_key: str | None = Header(default=None, alias="X-API-KEY"),
    db: Session = Depends(get_db),
) -> models.User | None:
    if not x_api_key:
        return None

    hashed = hash_api_key(x_api_key)
    user = db.query(models.User).filter(models.User.api_key == hashed).first()
    if not user:
        logger.warning("API key authentication failed")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Inactive user account",
        )

    sync_and_commit_usage_if_needed(db, user)
    ensure_subscription_active(user)
    ensure_api_quota(user, additional=1)
    increment_api_usage(user, amount=1)
    db.commit()

    return user


def get_current_user_for_api_or_jwt(
    api_key_user: models.User | None = Depends(get_current_user_from_api_key),
    jwt_user: models.User | None = Depends(get_current_user_optional),
) -> models.User:
    if api_key_user is not None:
        return api_key_user
    if jwt_user is not None:
        return jwt_user

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
    )


def get_optional_user_for_api_or_jwt(
    x_api_key: str | None = Header(default=None, alias="X-API-KEY"),
    db: Session = Depends(get_db),
    jwt_user: models.User | None = Depends(get_current_user_optional),
) -> models.User | None:
    if x_api_key:
        hashed = hash_api_key(x_api_key)
        user = db.query(models.User).filter(models.User.api_key == hashed).first()
        if not user:
            logger.warning("Optional API key authentication failed")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid API key",
            )
        return user

    return jwt_user


def require_role(minimum_role: str):
    def dependency(
        current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    ) -> models.User:
        if not has_role_or_above(current_user, minimum_role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"{minimum_role} role required",
            )
        return current_user

    return dependency


def is_admin_user(user: models.User) -> bool:
    return get_user_role(user) == "admin"
