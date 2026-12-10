from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from .config import settings

ALGO = "HS256"


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except ValueError:
        return False


def make_token(user_id: str, tenant_id: str | None, kind: str) -> str:
    life = timedelta(minutes=settings.access_minutes) if kind == "access" else timedelta(days=settings.refresh_days)
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": user_id, "tid": tenant_id, "typ": kind, "iat": now, "exp": now + life},
                      settings.jwt_secret, algorithm=ALGO)


def decode_token(token: str, kind: str) -> dict:
    data = jwt.decode(token, settings.jwt_secret, algorithms=[ALGO])
    if data.get("typ") != kind:
        raise jwt.InvalidTokenError("wrong token type")
    return data
