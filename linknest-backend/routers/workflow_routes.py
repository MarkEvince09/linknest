from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
from auth import get_user_role
from dependencies.auth_dependencies import get_current_user_for_api_or_jwt
from database import get_db
from schemas import WorkflowCreateRequest, WorkflowResponse, WorkflowUpdateRequest
from services.workflow_service import validate_workflow_config

router = APIRouter(prefix="/workflows", tags=["workflows"])


def _load_workflow_or_404(db: Session, workflow_id: int) -> models.Workflow:
    workflow = db.query(models.Workflow).filter(models.Workflow.id == workflow_id).first()
    if not workflow:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow not found")
    return workflow


def _assert_workflow_access(current_user: models.User, workflow: models.Workflow) -> None:
    if get_user_role(current_user) == "admin":
        return
    if workflow.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this workflow")


@router.post("", response_model=WorkflowResponse, status_code=status.HTTP_201_CREATED)
def create_workflow(
    payload: WorkflowCreateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> WorkflowResponse:
    normalized_config = validate_workflow_config(payload.rule_type, payload.rule_config)
    workflow = models.Workflow(
        user_id=current_user.id,
        name=payload.name.strip(),
        rule_type=payload.rule_type,
        rule_config=normalized_config,
        is_active=payload.is_active,
    )
    db.add(workflow)
    db.commit()
    db.refresh(workflow)
    return workflow


@router.get("", response_model=list[WorkflowResponse])
def list_workflows(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> list[WorkflowResponse]:
    query = db.query(models.Workflow)
    if get_user_role(current_user) != "admin":
        query = query.filter(models.Workflow.user_id == current_user.id)
    return query.order_by(models.Workflow.created_at.desc(), models.Workflow.id.desc()).all()


@router.put("/{workflow_id}", response_model=WorkflowResponse)
def update_workflow(
    workflow_id: int,
    payload: WorkflowUpdateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> WorkflowResponse:
    workflow = _load_workflow_or_404(db, workflow_id)
    _assert_workflow_access(current_user, workflow)

    next_rule_type = payload.rule_type or workflow.rule_type
    next_rule_config = payload.rule_config if payload.rule_config is not None else workflow.rule_config
    normalized_config = validate_workflow_config(next_rule_type, next_rule_config)

    workflow.rule_type = next_rule_type
    workflow.rule_config = normalized_config
    if payload.name is not None:
        workflow.name = payload.name.strip()
    if payload.is_active is not None:
        workflow.is_active = bool(payload.is_active)

    db.commit()
    db.refresh(workflow)
    return workflow


@router.delete("/{workflow_id}", status_code=status.HTTP_200_OK)
def deactivate_workflow(
    workflow_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
) -> dict[str, str]:
    workflow = _load_workflow_or_404(db, workflow_id)
    _assert_workflow_access(current_user, workflow)
    workflow.is_active = False
    db.commit()
    return {"detail": "Workflow deactivated"}
