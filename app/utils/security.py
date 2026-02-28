from datetime import datetime, timedelta, timezone
from typing import Any, Union, Optional

import jwt
from passlib.context import CryptContext

from app.core.config import settings
from app.utils.cache import cache

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(subject: Union[str, Any], user_id: int, expires_delta: timedelta = None) -> str:
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode = {"exp": expire, "sub": str(subject), "user_id": user_id}
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return encoded_jwt

async def create_refresh_token(subject: Union[str, Any], expires_delta: timedelta = None) -> str:
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
        expire_seconds = int(expires_delta.total_seconds())
    else:
        # Refresh tokens usually last longer, e.g., 7 days
        expire = datetime.now(timezone.utc) + timedelta(days=7)
        expire_seconds = 7 * 24 * 60 * 60
    
    to_encode = {"exp": expire, "sub": str(subject), "type": "refresh"}
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    
    await cache.set(f"refresh_token:{subject}", encoded_jwt, expire=expire_seconds)
    return encoded_jwt

async def verify_refresh_token(token: str) -> Optional[str]:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        username: str = payload.get("sub")
        if not username:
            return None
            
        stored_token = await cache.get(f"refresh_token:{username}")
        if not stored_token or stored_token != token:
            return None
            
        return username
    except jwt.InvalidTokenError:
        return None
