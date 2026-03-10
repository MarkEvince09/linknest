PLAN_LIMITS = {
    "free": 10,
    "starter": 100,
    "pro": 1000,
    "business": 10000,
    "admin": 1000000,
}


def get_plan_limit(plan_type: str) -> int:
    normalized = (plan_type or "free").lower()
    if normalized not in PLAN_LIMITS:
        raise ValueError("Invalid plan type")
    return PLAN_LIMITS[normalized]
