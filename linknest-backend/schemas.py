from datetime import datetime
from typing import Literal

from pydantic import AnyHttpUrl, BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    email: EmailStr
    username: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    username: str | None = None
    role: Literal["free", "pro", "admin"] = "free"
    created_at: datetime

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str
    role: Literal["free", "pro", "admin"]
    plan: Literal["free", "starter", "pro", "business"] | None = None


class ShortURLCreate(BaseModel):
    original_url: AnyHttpUrl
    custom_alias: str | None = None
    expires_at: datetime | None = None
    scheduled_time: datetime | None = None
    link_password: str | None = Field(default=None, min_length=4, max_length=128)


class ShortURLUpdate(BaseModel):
    original_url: AnyHttpUrl | None = None
    is_active: bool | None = None
    expires_at: datetime | None = None


class ShortURLResponse(BaseModel):
    original_url: str
    short_code: str
    batch_id: str | None = None
    custom_alias_used: bool = False
    click_count: int
    user_id: int | None
    expires_at: datetime | None
    scheduled_time: datetime | None = None
    is_active: bool
    short_url: str


class DailyClickCount(BaseModel):
    date: str
    clicks: int


class DeviceBreakdown(BaseModel):
    mobile: int
    desktop: int
    tablet: int
    unknown: int


class LinkAnalyticsResponse(BaseModel):
    short_code: str
    total_clicks: int
    clicks_today: int
    clicks_last_7_days: int
    clicks_last_30_days: int
    device_breakdown: DeviceBreakdown
    daily_click_counts: list[DailyClickCount]


class AdminUserResponse(BaseModel):
    id: int
    email: EmailStr
    username: str | None
    role: Literal["free", "pro", "admin"]
    plan: Literal["free", "starter", "pro", "business"] | None = None
    subscription_status: Literal["active", "canceled", "expired"] | None = None
    plan_type: str | None = None
    link_limit: int | None = None
    is_admin: bool | None = None
    total_links: int | None = None
    created_at: datetime


class AdminLinkResponse(BaseModel):
    id: int
    short_code: str
    original_url: str
    click_count: int
    is_active: bool
    is_deleted: bool
    deleted_at: datetime | None
    user_id: int
    owner_email: EmailStr
    expires_at: datetime | None


class UpdateUserPlanRequest(BaseModel):
    plan_type: Literal["free", "premium"]


class UpdateUserRoleRequest(BaseModel):
    role: Literal["free", "pro", "admin"]


class ToggleLinkResponse(BaseModel):
    short_code: str
    is_active: bool


class ApiKeyResponse(BaseModel):
    api_key: str


class SignupResponse(BaseModel):
    message: str


class BioLinkCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    original_url: AnyHttpUrl
    position_order: int = Field(default=0, ge=0)


class BioLinkResponse(BaseModel):
    id: int
    title: str
    original_url: str
    short_code: str | None
    position_order: int
    is_active: bool
    click_count: int
    created_at: datetime
    updated_at: datetime


class BioProfileCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    display_name: str | None = Field(default=None, max_length=100)
    bio_description: str | None = Field(default=None, max_length=500)
    profile_image_url: AnyHttpUrl | None = None
    theme: str | None = Field(default=None, max_length=2000)


class BioProfileUpdate(BaseModel):
    display_name: str | None = None
    bio_description: str | None = None
    profile_image_url: AnyHttpUrl | None = None
    theme: str | None = None


class BioProfileResponse(BaseModel):
    id: int
    username: str
    display_name: str | None
    bio_description: str | None
    profile_image_url: str | None
    theme: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    links: list[BioLinkResponse] = []


class QRGenerateResponse(BaseModel):
    qr_id: int
    short_code: str
    qr_image_url: str
    download_png_url: str
    download_svg_url: str


class QRScanResponse(BaseModel):
    id: int
    ip_address: str | None
    user_agent: str | None
    referrer: str | None
    device_type: str
    clicked_at: datetime


class QRAnalyticsResponse(BaseModel):
    qr_id: int
    short_code: str
    total_scans: int
    last_10_scans: list[QRScanResponse]
    device_breakdown: DeviceBreakdown


class CountryDistributionItem(BaseModel):
    country: str
    count: int


class DeviceDistributionItem(BaseModel):
    device: str
    count: int


class BrowserDistributionItem(BaseModel):
    browser: str
    count: int


class OSDistributionItem(BaseModel):
    os: str
    count: int


class RecentClickItem(BaseModel):
    ip: str | None
    country: str | None
    device: str | None
    browser: str | None
    referrer: str | None
    clicked_at: datetime


class LinkAnalyticsDetailedResponse(BaseModel):
    total_clicks: int
    unique_ips: int | None = None
    country_distribution: list[CountryDistributionItem] = Field(default_factory=list)
    device_distribution: list[DeviceDistributionItem] = Field(default_factory=list)
    browser_distribution: list[BrowserDistributionItem] = Field(default_factory=list)
    os_distribution: list[OSDistributionItem] = Field(default_factory=list)
    recent_clicks: list[RecentClickItem] = Field(default_factory=list)
    advanced_breakdown: dict | None = None


class TopClickedLinkItem(BaseModel):
    short_code: str
    original_url: str
    total_clicks: int


class GlobalAnalyticsResponse(BaseModel):
    total_links: int
    total_clicks: int
    top_clicked_links: list[TopClickedLinkItem]


class BulkLinkInput(BaseModel):
    original_url: str
    custom_alias: str | None = None
    expires_at: datetime | str | None = None
    expiry_date: datetime | str | None = None


class BulkCreateRequest(BaseModel):
    links: list[BulkLinkInput] = Field(min_length=1)


class BulkCreatedItem(BaseModel):
    original_url: str
    short_code: str
    short_url: str


class BulkFailedItem(BaseModel):
    original_url: str | None
    error: str


class BulkCreateResponse(BaseModel):
    batch_id: str
    created: list[BulkCreatedItem]
    failed: list[BulkFailedItem]


class WorkflowCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    rule_type: Literal["auto_expiry", "click_limit", "geo_redirect", "utm_append"]
    rule_config: dict
    is_active: bool = True


class WorkflowUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    rule_type: Literal["auto_expiry", "click_limit", "geo_redirect", "utm_append"] | None = None
    rule_config: dict | None = None
    is_active: bool | None = None


class WorkflowResponse(BaseModel):
    id: int
    user_id: int
    name: str | None
    rule_type: str
    rule_config: dict | None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class SubscriptionUsage(BaseModel):
    monthly_links_used: int
    monthly_alias_used: int
    api_calls_today: int


class SubscriptionLimits(BaseModel):
    monthly_links_limit: int | None
    monthly_alias_limit: int | None
    api_calls_daily_limit: int | None
    team_members_limit: int | None
    custom_domains_limit: int | None


class SubscriptionSummaryResponse(BaseModel):
    plan: Literal["free", "starter", "pro", "business"]
    subscription_status: Literal["active", "canceled", "expired"]
    usage: SubscriptionUsage
    limits: SubscriptionLimits
    features: dict


class AdminSubscriptionUpdateRequest(BaseModel):
    plan: Literal["free", "starter", "pro", "business"]
    subscription_status: Literal["active", "canceled", "expired"] = "active"


class TeamAddMemberRequest(BaseModel):
    email: EmailStr
    role: Literal["owner", "admin", "editor", "viewer"] = "viewer"


class TeamMemberResponse(BaseModel):
    id: int
    owner_id: int
    member_id: int
    role: Literal["owner", "admin", "editor", "viewer"]
    created_at: datetime

    model_config = {"from_attributes": True}




class ScheduleLinkRequest(BaseModel):
    original_url: AnyHttpUrl
    scheduled_time: datetime
    custom_alias: str | None = None
    expires_at: datetime | None = None
    link_password: str | None = Field(default=None, min_length=4, max_length=128)


class GenerateQRRequest(BaseModel):
    short_code: str = Field(min_length=4, max_length=15)


# ── Admin schemas ─────────────────────────────────────────────────────────────

class AdminOverviewResponse(BaseModel):
    total_users: int
    total_links: int
    total_clicks: int
    active_links: int
    disabled_links: int
    deleted_links: int
    blacklisted_domains: int


class BlacklistDomainRequest(BaseModel):
    domain: str = Field(min_length=2, max_length=255)
    reason: str | None = Field(default=None, max_length=255)


class BlacklistDomainResponse(BaseModel):
    id: int
    domain: str
    reason: str | None
    added_by: int | None
    created_at: datetime

    model_config = {"from_attributes": True}


class UserDashboardStats(BaseModel):
    total_links: int
    active_links: int
    total_clicks: int
    clicks_last_24h: int
    clicks_last_7d: int
    links_limit: int
    links_used: int
    plan: str
    recent_activity: list[RecentClickItem]
    top_links: list[ShortURLResponse]
