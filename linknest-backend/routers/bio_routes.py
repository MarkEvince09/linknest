from fastapi import APIRouter, Depends, HTTPException, status, Path, Query
from sqlalchemy.orm import Session
import uuid
import re

import models
import schemas
from database import get_db
from dependencies.auth_dependencies import get_current_user_for_api_or_jwt

router = APIRouter(prefix="/bio", tags=["Bio"])

def validate_username(username: str):
    if not re.match(r"^[a-zA-Z0-9_.-]+$", username):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username can only contain alphanumeric characters, dots, underscores, and dashes."
        )

@router.post("/profile", response_model=schemas.BioProfileResponse)
def create_bio_profile(
    profile_in: schemas.BioProfileCreate,
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    db: Session = Depends(get_db)
):
    validate_username(profile_in.username)
    
    existing = db.query(models.BioProfile).filter(models.BioProfile.user_id == current_user.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="User already has a bio profile.")
        
    username_taken = db.query(models.BioProfile).filter(models.BioProfile.username == profile_in.username).first()
    if username_taken:
        raise HTTPException(status_code=409, detail="Username is already taken.")
        
    new_profile = models.BioProfile(
        user_id=current_user.id,
        username=profile_in.username,
        display_name=profile_in.display_name,
        bio_description=profile_in.bio_description,
        profile_image_url=profile_in.profile_image_url,
        theme=profile_in.theme
    )
    db.add(new_profile)
    db.commit()
    db.refresh(new_profile)
    return new_profile

@router.get("/profile/me", response_model=schemas.BioProfileResponse)
def get_my_bio_profile(
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    db: Session = Depends(get_db)
):
    profile = db.query(models.BioProfile).filter(models.BioProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Bio profile not found.")
    return profile

@router.put("/profile", response_model=schemas.BioProfileResponse)
def update_bio_profile(
    profile_in: schemas.BioProfileUpdate,
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    db: Session = Depends(get_db)
):
    profile = db.query(models.BioProfile).filter(models.BioProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Bio profile not found.")

    update_data = profile_in.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(profile, key, value)
        
    db.commit()
    db.refresh(profile)
    return profile

@router.post("/link", response_model=schemas.BioLinkResponse)
def add_bio_link(
    link_in: schemas.BioLinkCreate,
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    db: Session = Depends(get_db)
):
    profile = db.query(models.BioProfile).filter(models.BioProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Bio profile not found.")
        
    new_link = models.BioLink(
        bio_profile_id=profile.id,
        title=link_in.title,
        original_url=str(link_in.original_url),
        position_order=link_in.position_order
    )
    db.add(new_link)
    db.commit()
    db.refresh(new_link)
    return new_link

@router.put("/link/{link_id}", response_model=schemas.BioLinkResponse)
def update_bio_link(
    link_id: int,
    link_in: schemas.BioLinkCreate,
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    db: Session = Depends(get_db)
):
    profile = db.query(models.BioProfile).filter(models.BioProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Bio profile not found.")
        
    link = db.query(models.BioLink).filter(models.BioLink.id == link_id, models.BioLink.bio_profile_id == profile.id).first()
    if not link:
        raise HTTPException(status_code=404, detail="Link not found.")
        
    link.title = link_in.title
    link.original_url = str(link_in.original_url)
    link.position_order = link_in.position_order
    db.commit()
    db.refresh(link)
    return link

@router.delete("/link/{link_id}")
def remove_bio_link(
    link_id: int,
    current_user: models.User = Depends(get_current_user_for_api_or_jwt),
    db: Session = Depends(get_db)
):
    profile = db.query(models.BioProfile).filter(models.BioProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Bio profile not found.")
        
    link = db.query(models.BioLink).filter(models.BioLink.id == link_id, models.BioLink.bio_profile_id == profile.id).first()
    if not link:
        raise HTTPException(status_code=404, detail="Link not found.")
        
    db.delete(link)
    db.commit()
    return {"message": "Link removed successfully."}

@router.get("/public/{username}", response_model=schemas.BioProfileResponse)
def get_public_bio_profile(
    username: str = Path(..., min_length=1),
    db: Session = Depends(get_db)
):
    profile = db.query(models.BioProfile).filter(models.BioProfile.username == username, models.BioProfile.is_active == True).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found or is inactive.")
        
    return profile
