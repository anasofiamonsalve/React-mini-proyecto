
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import HTTPException, status
from pwdlib import PasswordHash

from app.core.config import get_settings

password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Genera un hash seguro de la contraseña."""
    return password_hasher.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Comprueba si la contraseña coincide con el hash."""
    try:
        return password_hasher.verify(
            plain_password,
            hashed_password
        )
    except (ValueError, TypeError):
        return False


def create_access_token(
    *,
    subject: str,
    role: str,
    permissions: list[str],
    remember_me: bool = False
) -> str:

    settings = get_settings()

    if not settings.secret_key or len(settings.secret_key) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Falta configurar SECRET_KEY en Backend/.env."
        )

    if remember_me:
        expires_delta = timedelta(
            days=settings.remember_token_expire_days
        )
    else:
        expires_delta = timedelta(
            minutes=settings.access_token_expire_minutes
        )

    now = datetime.now(timezone.utc)

    payload = {
        "sub": subject,
        "role": role,
        "permissions": permissions,
        "iat": now,
        "exp": now + expires_delta,
    }

    return jwt.encode(
        payload,
        settings.secret_key,
        algorithm="HS256"
    )
