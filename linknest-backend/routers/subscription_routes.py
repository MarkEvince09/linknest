from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from dependencies.auth_dependencies import get_current_user_for_api_or_jwt
from database import get_db
from schemas import (
    SubscriptionSummaryResponse,
    TeamAddMemberRequest,
    TeamMemberResponse,
)
from services.plan_service import (
    ensure_feature_access,
    ensure_limit,
    ensure_subscription_active,
    get_plan_config,
    get_user_plan,
)
from services.usage_service import sync_and_commit_usage_if_needed, usage_payload

router = APIRouter(tags=["subscription"])


@router.get("/subscription/me", response_model=SubscriptionSummaryResponse)
def get_my_subscription(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> SubscriptionSummaryResponse:
    sync_and_commit_usage_if_needed(db, current_user)
    payload = usage_payload(current_user)
    return SubscriptionSummaryResponse(**payload)


@router.post("/team/add-member", response_model=TeamMemberResponse, status_code=status.HTTP_201_CREATED)
def add_team_member(
    payload: TeamAddMemberRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> TeamMemberResponse:
    sync_and_commit_usage_if_needed(db, current_user)
    ensure_subscription_active(current_user)
    plan = get_user_plan(current_user)
    config = get_plan_config(plan)

    max_team_members = config.get("team_members")

    member = (
        db.query(models.User)
        .filter(models.User.email == payload.email.strip().lower())
        .first()
    )
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member user not found")
    if member.id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Owner is already part of the team")

    existing_link = (
        db.query(models.Team)
        .filter(models.Team.owner_id == current_user.id, models.Team.member_id == member.id)
        .first()
    )
    if existing_link:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Member already added to the team")

    current_team_members = (
        db.query(func.count(models.Team.id))
        .filter(models.Team.owner_id == current_user.id)
        .scalar()
        or 0
    )
    # Team limit includes the owner seat.
    ensure_limit(
        current_value=int(current_team_members) + 1,
        additional=1,
        limit_value=max_team_members,
        error_code="PLAN_LIMIT_REACHED",
        message="You have reached your team member limit.",
        upgrade_suggestion="Upgrade to Business to add more team members.",
    )

    team_row = models.Team(
        owner_id=current_user.id,
        member_id=member.id,
        role=payload.role,
    )
    db.add(team_row)
    db.commit()
    db.refresh(team_row)
    return team_row
