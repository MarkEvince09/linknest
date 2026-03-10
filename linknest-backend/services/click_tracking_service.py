from __future__ import annotations

import ipaddress
import re
import time
from threading import Lock
from typing import Any

import requests

try:
    from user_agents import parse as parse_user_agent_library
except Exception:  # pragma: no cover - fallback when dependency is unavailable
    parse_user_agent_library = None


_HEADER_SANITIZE_PATTERN = re.compile(r"[\x00-\x1f\x7f]")
_GEO_CACHE_TTL_SECONDS = 3600
_geo_cache: dict[str, tuple[float, dict[str, str | None]]] = {}
_geo_cache_lock = Lock()


def sanitize_header_value(value: str | None, max_length: int = 2000) -> str | None:
    if not value:
        return None
    cleaned = _HEADER_SANITIZE_PATTERN.sub(" ", value).strip()
    if not cleaned:
        return None
    return cleaned[:max_length]


def parse_user_agent(user_agent: str | None) -> tuple[str, str, str]:
    raw = sanitize_header_value(user_agent, max_length=1000) or ""
    if not raw:
        return "unknown", "unknown", "unknown"

    if parse_user_agent_library:
        parsed = parse_user_agent_library(raw)
        if parsed.is_bot:
            device_type = "bot"
        elif parsed.is_tablet:
            device_type = "tablet"
        elif parsed.is_mobile:
            device_type = "mobile"
        else:
            device_type = "desktop"

        browser = parsed.browser.family or "unknown"
        os_name = parsed.os.family or "unknown"
        return device_type, browser[:100], os_name[:100]

    lowered = raw.lower()
    if "bot" in lowered or "crawl" in lowered or "spider" in lowered:
        device_type = "bot"
    elif "ipad" in lowered or "tablet" in lowered:
        device_type = "tablet"
    elif "mobile" in lowered or "iphone" in lowered or "android" in lowered:
        device_type = "mobile"
    else:
        device_type = "desktop"

    if "edg" in lowered:
        browser = "Edge"
    elif "chrome" in lowered:
        browser = "Chrome"
    elif "safari" in lowered and "chrome" not in lowered:
        browser = "Safari"
    elif "firefox" in lowered:
        browser = "Firefox"
    elif "opera" in lowered or "opr" in lowered:
        browser = "Opera"
    else:
        browser = "unknown"

    if "windows" in lowered:
        os_name = "Windows"
    elif "mac os" in lowered or "macintosh" in lowered:
        os_name = "macOS"
    elif "android" in lowered:
        os_name = "Android"
    elif "iphone" in lowered or "ipad" in lowered or "ios" in lowered:
        os_name = "iOS"
    elif "linux" in lowered:
        os_name = "Linux"
    else:
        os_name = "unknown"

    return device_type, browser, os_name


def _is_lookup_eligible_ip(ip_address: str | None) -> bool:
    if not ip_address:
        return False
    try:
        parsed = ipaddress.ip_address(ip_address)
    except ValueError:
        return False
    return not (
        parsed.is_loopback
        or parsed.is_private
        or parsed.is_link_local
        or parsed.is_reserved
        or parsed.is_multicast
    )


def get_geo_location(ip_address: str | None) -> dict[str, str | None]:
    if not _is_lookup_eligible_ip(ip_address):
        return {"country": None, "city": None, "latitude": None, "longitude": None}

    assert ip_address is not None
    now = time.time()
    with _geo_cache_lock:
        cached = _geo_cache.get(ip_address)
        if cached and (now - cached[0]) < _GEO_CACHE_TTL_SECONDS:
            return cached[1]

    result = {"country": None, "city": None, "latitude": None, "longitude": None}
    try:
        response = requests.get(
            f"http://ip-api.com/json/{ip_address}",
            params={"fields": "status,country,city,lat,lon"},
            timeout=0.8,
        )
        if response.ok:
            payload: dict[str, Any] = response.json()
            if payload.get("status") == "success":
                lat = payload.get("lat")
                lon = payload.get("lon")
                result = {
                    "country": sanitize_header_value(str(payload.get("country") or ""), 100),
                    "city": sanitize_header_value(str(payload.get("city") or ""), 100),
                    "latitude": sanitize_header_value(str(lat), 50) if lat is not None else None,
                    "longitude": sanitize_header_value(str(lon), 50) if lon is not None else None,
                }
    except Exception:
        result = {"country": None, "city": None, "latitude": None, "longitude": None}

    with _geo_cache_lock:
        _geo_cache[ip_address] = (now, result)

    return result
