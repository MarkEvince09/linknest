from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

import models
from auth import create_access_token, get_password_hash, get_user_role, verify_password
from database import get_db
from plans import get_plan_limit
from schemas import SignupResponse, Token, UserCreate, UserLogin
from services.logging_config import get_logger
from services.plan_service import get_user_plan
from services.usage_service import default_usage_values
from rate_limiter import rate_limit_dependency, get_client_ip
from services.security_service import report_security_event

logger = get_logger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=SignupResponse, status_code=status.HTTP_201_CREATED)
def signup_user(payload: UserCreate, db: Session = Depends(get_db)) -> SignupResponse:
    normalized_email = payload.email.strip().lower()
    normalized_username = payload.username.strip().lower()

    existing_user = db.query(models.User).filter(models.User.email == normalized_email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )
    existing_username = (
        db.query(models.User)
        .filter(models.User.username == normalized_username)
        .first()
    )
    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username is already taken",
        )

    user = models.User(
        email=normalized_email,
        username=normalized_username,
        hashed_password=get_password_hash(payload.password),
        role="free",
        is_active=True,
        plan_type="free",
        link_limit=get_plan_limit("free"),
        is_admin=False,
        **default_usage_values(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    logger.info("User registered id=%s", user.id)

    return SignupResponse(message="User created successfully")


@router.post("/register", response_model=SignupResponse, status_code=status.HTTP_201_CREATED)
def register_user_alias(payload: UserCreate, db: Session = Depends(get_db)) -> SignupResponse:
    return signup_user(payload, db)


@router.post("/login", response_model=Token, status_code=status.HTTP_200_OK)
def login_user(
    payload: UserLogin,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    _rate_limit: None = Depends(rate_limit_dependency("login", ip_only=True)),
) -> Token:
    normalized_email = payload.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == normalized_email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        # Report login failure for brute-force tracking
        report_security_event(db, get_client_ip(request), "FAILED_LOGIN", severity=5)
        logger.warning("Failed login attempt for email=%s", payload.email)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(
        data={
            "sub": user.email,
            "email": user.email,
            "user_id": user.id,
            "role": get_user_role(user),
        }
    )
    logger.info("User login success id=%s", user.id)
    return Token(
        access_token=access_token,
        token_type="bearer",
        role=get_user_role(user),
        plan=get_user_plan(user),
    )
