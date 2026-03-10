"""
services/security_service.py
~~~~~~~~~~~~~~~~~~~~~~~~~~~~

Core logic for abuse detection and automated IP banning.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from services.logging_config import get_logger

logger = get_logger(__name__)

# Config: threshold of 'severity' points within 1 hour to trigger a ban.
BAN_THRESHOLD: int = 20
BAN_DURATION_HOURS: int = 24


def report_security_event(
    db: Session, 
    ip_address: str, 
    event_type: str, 
    severity: int = 1
) -> None:
    """
    Log a security offense for the given IP. 
    If total severity exceeds threshold, trigger an automated ban.
    """
    new_event = models.SecurityEvent(
        ip_address=ip_address,
        event_type=event_type,
        severity=severity
    )
    db.add(new_event)
    db.commit()

    # check current score in the last hour
    hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    total_severity = (
        db.query(func.sum(models.SecurityEvent.severity))
        .filter(
            models.SecurityEvent.ip_address == ip_address,
            models.SecurityEvent.created_at >= hour_ago
        )
        .scalar() or 0
    )

    if total_severity >= BAN_THRESHOLD:
        ban_ip(db, ip_address, f"Auto-ban: {event_type} threshold exceeded ({total_severity} pts)")


def ban_ip(db: Session, ip_address: str, reason: str, hours: int = BAN_DURATION_HOURS) -> None:
    """Add an IP to the blocked list."""
    expires_at = datetime.now(timezone.utc) + timedelta(hours=hours)
    
    # upsert
    existing = db.query(models.BlockedIP).filter(models.BlockedIP.ip_address == ip_address).first()
    if existing:
        existing.reason = reason
        existing.expires_at = expires_at
    else:
        new_ban = models.BlockedIP(
            ip_address=ip_address,
            reason=reason,
            expires_at=expires_at
        )
        db.add(new_ban)
    
    db.commit()
    logger.warning("IP %s BANNED for %s hours. Reason: %s", ip_address, hours, reason)


def is_ip_blocked(db: Session, ip_address: str) -> bool:
    """Check if an IP is currently banned."""
    ban = db.query(models.BlockedIP).filter(models.BlockedIP.ip_address == ip_address).first()
    if not ban:
        return False
    
    if ban.expires_at and ban.expires_at < datetime.now(timezone.utc):
        # Ban expired – cleanup
        db.delete(ban)
        db.commit()
        return False
        
    return True
