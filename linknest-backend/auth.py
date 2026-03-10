from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

import models
from config.settings import settings
from database import get_db

SECRET_KEY = settings.SECRET_KEY
ALGORITHM = settings.JWT_ALGORITHM
ACCESS_TOKEN_EXPIRE_MINUTES = settings.ACCESS_TOKEN_EXPIRE_MINUTES

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)
ROLE_ORDER = {"free": 1, "starter": 2, "pro":3, "business": 10, "admin": 100}


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_user_role(user: models.User) -> str:
    """Resolve the logical role for rate-limiting and access control."""
    # 1. Check explicit 'role' first (usually 'admin','pro','free')
    explicit_role = (getattr(user, "role", None) or "").lower()

    # 2. Map to granular 'plan' if available ('starter','pro','business','free')
    plan = (getattr(user, "plan", None) or "").lower()

    if explicit_role == "admin":
        return "admin"

    if plan in ROLE_ORDER:
        return plan

    if explicit_role in ROLE_ORDER:
        return explicit_role

    if getattr(user, "is_admin", False):
        return "admin"

    legacy_plan = (getattr(user, "plan_type", "") or "").lower()
    if legacy_plan in {"premium", "pro"}:
        return "pro"

    return "free"


def has_role_or_above(user: models.User, minimum_role: str) -> bool:
    required = ROLE_ORDER.get((minimum_role or "").lower())
    if required is None:
        return False
    current = ROLE_ORDER.get(get_user_role(user), 0)
    return current >= required


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> models.User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        email = payload.get("email") or payload.get("sub")
    except JWTError as exc:
        raise credentials_exception from exc

    user = None
    if user_id is not None:
        try:
            user = db.query(models.User).filter(models.User.id == int(user_id)).first()
        except (TypeError, ValueError):
            user = None
    if user is None and email:
        user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Inactive user account",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def get_current_user_optional(
    token: str | None = Depends(oauth2_scheme_optional),
    db: Session = Depends(get_db),
) -> models.User | None:
    if not token:
        return None

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        email = payload.get("email") or payload.get("sub")
        if not email:
            if user_id is None:
                return None
    except JWTError:
        return None

    user = None
    if user_id is not None:
        try:
            user = db.query(models.User).filter(models.User.id == int(user_id)).first()
        except (TypeError, ValueError):
            user = None
    if user is None and email:
        user = db.query(models.User).filter(models.User.email == email).first()
    if user and not user.is_active:
        return None
    return user
