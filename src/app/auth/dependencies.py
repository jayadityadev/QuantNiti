"""FastAPI dependencies for authentication and authorization."""

import hmac
import logging
from typing import Optional

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.security import decode_token
from app.core.config import settings
from app.db.models import User
from app.db.session import get_db

logger = logging.getLogger("quantniti.auth")

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login",
    auto_error=False,
)


def _load_user(db: Session, user_id: str) -> Optional[User]:
    """The user with this id. Ends the read transaction so the request's session hands its pooled
    connection back: the repositories open their own sessions, and holding this one meanwhile
    would let a burst of signed-in requests take every connection and wait for one more."""
    user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    db.commit()  # expire_on_commit=False: the loaded user stays usable
    return user


def get_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Strict authentication dependency requiring a valid Bearer JWT.

    Raises:
        HTTPException 401: If token is missing, invalid, expired, or user not found.
        HTTPException 403: If user account is inactive.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if not token:
        raise credentials_exception

    try:
        payload = decode_token(token)
        if payload.get("token_type") != "access":
            raise credentials_exception
        user_id = payload.get("sub")
        if not user_id:
            raise credentials_exception
    except Exception as exc:
        logger.debug(f"JWT decode error: {exc}")
        raise credentials_exception

    user = _load_user(db, user_id)
    if user is None:
        raise credentials_exception

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account",
        )

    return user


def require_admin(x_admin_key: Optional[str] = Header(default=None)) -> None:
    """Operator-only routes: the X-Admin-Key header must equal the ADMIN_API_KEY setting.

    With no key configured the routes are off for everyone, so an anonymous visitor can never
    trigger them. 403 (not 401) either way: no user login grants this.
    """
    configured = settings.admin_api_key
    if not configured or not x_admin_key or not hmac.compare_digest(
        x_admin_key.encode("utf-8"), configured.encode("utf-8")
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator access required.")


def get_optional_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    """Frictionless guest preview fallback dependency.

    Returns the authenticated User if a valid Bearer token is provided.
    Returns None if no token or an invalid token is provided, allowing
    guest workflows to proceed smoothly without raising an HTTPException.
    """
    if not token:
        return None

    try:
        payload = decode_token(token)
        if payload.get("token_type") != "access":
            return None
        user_id = payload.get("sub")
        if not user_id:
            return None

        user = _load_user(db, user_id)
        if user and user.is_active:
            return user
        return None
    except Exception:
        # Silently fall back to guest mode for any invalid/expired token in optional route
        return None
