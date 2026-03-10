import hashlib
import secrets

from config.settings import settings


def generate_api_key() -> str:
    # token_urlsafe(32) gives a 32+ char random key suitable for API auth.
    return secrets.token_urlsafe(32)


def hash_api_key(api_key: str) -> str:
    digest = hashlib.sha256(f"{settings.SECRET_KEY}:{api_key}".encode("utf-8"))
    return digest.hexdigest()
