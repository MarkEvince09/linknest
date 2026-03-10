from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, DateTime, Enum, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base

PLAN_ENUM = ("free", "premium")
ROLE_ENUM = ("free", "pro", "admin")
SUBSCRIPTION_PLAN_ENUM = ("free", "starter", "pro", "business")
SUBSCRIPTION_STATUS_ENUM = ("active", "canceled", "expired")
TEAM_ROLE_ENUM = ("owner", "admin", "editor", "viewer")


class ShortURL(Base):
    __tablename__ = "short_urls"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    original_url: Mapped[str] = mapped_column(String(1000), nullable=False)
    short_code: Mapped[str] = mapped_column(String(15), unique=True, index=True)
    batch_id: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    custom_alias_used: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    click_count: Mapped[int] = mapped_column(Integer, default=0)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    scheduled_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    owner: Mapped["User | None"] = relationship("User", back_populates="links")
    click_logs: Mapped[list["ClickLog"]] = relationship(
        "ClickLog", back_populates="short_url", cascade="all, delete-orphan"
    )
    link_clicks: Mapped[list["LinkClick"]] = relationship(
        "LinkClick", back_populates="short_url", cascade="all, delete-orphan"
    )
    qr_code: Mapped["QRCode | None"] = relationship(
        "QRCode",
        back_populates="short_url",
        cascade="all, delete-orphan",
        uselist=False,
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    username: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column("password_hash", String(255), nullable=False)
    role: Mapped[str] = mapped_column(
        Enum(*ROLE_ENUM, name="role_enum"),
        nullable=False,
        default="free",
        server_default="free",
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    api_key: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    plan: Mapped[str] = mapped_column(
        Enum(*SUBSCRIPTION_PLAN_ENUM, name="subscription_plan_enum"),
        nullable=False,
        default="free",
        server_default="free",
        index=True,
    )
    subscription_status: Mapped[str] = mapped_column(
        Enum(*SUBSCRIPTION_STATUS_ENUM, name="subscription_status_enum"),
        nullable=False,
        default="active",
        server_default="active",
        index=True,
    )
    monthly_link_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    monthly_alias_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    api_calls_today: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    api_last_reset_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    plan_type: Mapped[str] = mapped_column(
        Enum(*PLAN_ENUM, name="plan_type_enum"),
        nullable=False,
        default="free",
        server_default="free",
    )
    link_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=10, server_default="10")
    is_admin: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    links: Mapped[list["ShortURL"]] = relationship(
        "ShortURL", back_populates="owner", cascade="all, delete"
    )
    workflows: Mapped[list["Workflow"]] = relationship(
        "Workflow", back_populates="user", cascade="all, delete-orphan"
    )
    owned_team_memberships: Mapped[list["Team"]] = relationship(
        "Team",
        back_populates="owner",
        cascade="all, delete-orphan",
        foreign_keys="Team.owner_id",
    )
    member_team_memberships: Mapped[list["Team"]] = relationship(
        "Team",
        back_populates="member",
        cascade="all, delete-orphan",
        foreign_keys="Team.member_id",
    )


class Team(Base):
    __tablename__ = "teams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    member_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(
        Enum(*TEAM_ROLE_ENUM, name="team_role_enum"),
        nullable=False,
        default="viewer",
        server_default="viewer",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    owner: Mapped["User"] = relationship("User", foreign_keys=[owner_id], back_populates="owned_team_memberships")
    member: Mapped["User"] = relationship("User", foreign_keys=[member_id], back_populates="member_team_memberships")


class ClickLog(Base):
    __tablename__ = "click_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    short_code: Mapped[str] = mapped_column(
        String(15), ForeignKey("short_urls.short_code"), nullable=False, index=True
    )
    ip_address: Mapped[str] = mapped_column(String(45), nullable=False)
    user_agent: Mapped[str] = mapped_column(String(500), nullable=False)
    device_type: Mapped[str] = mapped_column(String(20), nullable=False)
    clicked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    short_url: Mapped["ShortURL"] = relationship("ShortURL", back_populates="click_logs")


class LinkClick(Base):
    __tablename__ = "link_clicks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    short_url_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("short_urls.id", ondelete="CASCADE"), nullable=False, index=True
    )
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(Text, nullable=True)
    device_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    browser: Mapped[str | None] = mapped_column(String(100), nullable=True)
    os: Mapped[str | None] = mapped_column(String(100), nullable=True)
    referrer: Mapped[str | None] = mapped_column(Text, nullable=True)
    country: Mapped[str | None] = mapped_column(String(100), nullable=True)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    latitude: Mapped[str | None] = mapped_column(String(50), nullable=True)
    longitude: Mapped[str | None] = mapped_column(String(50), nullable=True)
    clicked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), index=True
    )

    short_url: Mapped["ShortURL"] = relationship("ShortURL", back_populates="link_clicks")


class Workflow(Base):
    __tablename__ = "workflows"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    rule_type: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    rule_config: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    user: Mapped["User"] = relationship("User", back_populates="workflows")


class QRCode(Base):
    __tablename__ = "qr_codes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    short_url_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("short_urls.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    qr_image_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    short_url: Mapped["ShortURL"] = relationship("ShortURL", back_populates="qr_code")
    qr_clicks: Mapped[list["QRClick"]] = relationship(
        "QRClick",
        back_populates="qr_code",
        cascade="all, delete-orphan",
        order_by="QRClick.clicked_at.desc()",
    )


class QRClick(Base):
    __tablename__ = "qr_clicks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    qr_code_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("qr_codes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(Text, nullable=True)
    referrer: Mapped[str | None] = mapped_column(Text, nullable=True)
    clicked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), index=True
    )

    qr_code: Mapped["QRCode"] = relationship("QRCode", back_populates="qr_clicks")


class BioProfile(Base):
    __tablename__ = "bio_profiles"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    username: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    display_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    bio_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    profile_image_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    theme: Mapped[str | None] = mapped_column(String(2000), nullable=True)  # Can store JSON or string identifier
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
    
    owner: Mapped["User"] = relationship("User", backref="bio_profiles")
    links: Mapped[list["BioLink"]] = relationship(
        "BioLink",
        back_populates="bio_profile",
        cascade="all, delete-orphan",
        order_by="BioLink.position_order, BioLink.id",
    )


class BioLink(Base):
    __tablename__ = "bio_links"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    bio_profile_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("bio_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    original_url: Mapped[str] = mapped_column(String(1000), nullable=False)
    short_code: Mapped[str | None] = mapped_column(
        String(15), nullable=True, index=True
    )
    position_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    click_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
    
    bio_profile: Mapped["BioProfile"] = relationship("BioProfile", back_populates="links")


class DomainBlacklist(Base):
    """Domains blocked from being shortened. Stored lowercase, no protocol."""

    __tablename__ = "domain_blacklist"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    domain: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    added_by: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class SecurityEvent(Base):
    """Offenses tracked for a specific IP address (failed logins, 404 scans, etc)."""
    __tablename__ = "security_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    ip_address: Mapped[str] = mapped_column(String(45), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(50), nullable=False)  # Example: '404_SCAN', 'FAILED_LOGIN'
    severity: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class BlockedIP(Base):
    """IP addresses in the 'jail', banned temporarily or permanently."""
    __tablename__ = "blocked_ips"

    ip_address: Mapped[str] = mapped_column(String(45), primary_key=True)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True) # NULL = Permanent
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
