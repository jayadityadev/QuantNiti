"""Authentication and user profile REST API routes."""

import logging
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user, get_optional_user
from app.auth.ratelimit import (
    LOGIN_BY_ACCOUNT,
    LOGIN_BY_ADDRESS,
    REGISTER_BY_ADDRESS,
    client_address,
)
from app.auth.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.core.config import settings
from app.db.models import RefreshTokenRecord, User
from app.db.session import get_db
from app.schemas.basket import RiskPersona

logger = logging.getLogger("quantniti.auth.api")

router = APIRouter(tags=["Authentication"])

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# Request & Response Schemas
class RegisterRequest(BaseModel):
    email: str = Field(..., description="Valid email address")
    password: str = Field(..., min_length=6, max_length=72, description="Password (6 to 72 characters)")
    full_name: Optional[str] = Field(None, max_length=255, description="Full display name")

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not EMAIL_REGEX.match(clean):
            raise ValueError("Invalid email format")
        return clean


class LoginRequest(BaseModel):
    email: str = Field(..., description="Account email address")
    password: str = Field(..., min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return v.strip().lower()


class RefreshRequest(BaseModel):
    refresh_token: str = Field(..., description="Valid JWT refresh token")


class RiskPersonaRequest(BaseModel):
    persona: RiskPersona


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: Optional[str] = None
    created_at: Optional[str] = None
    is_active: bool
    is_guest: bool = False
    risk_persona: Optional[RiskPersona] = None


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse


class TokenRefreshResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class MeResponse(UserResponse):
    pass


def _stored_persona(user: User) -> Optional[RiskPersona]:
    """The saved persona, or None when unset or not one of the four known names."""
    try:
        return RiskPersona(user.risk_persona) if user.risk_persona else None
    except ValueError:
        return None


def _build_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        created_at=user.created_at.isoformat() if user.created_at else None,
        is_active=user.is_active,
        is_guest=False,
        risk_persona=_stored_persona(user),
    )


# Compared against when the email is unknown, so a miss takes as long as a wrong password.
_DUMMY_HASH = hash_password("quantniti-timing-equaliser")


def _issue_refresh_token(db: Session, user: User) -> str:
    """A refresh token that can be exchanged exactly once (see refresh_token)."""
    jti = uuid.uuid4().hex
    expires = datetime.now(timezone.utc) + timedelta(days=settings.jwt_refresh_expire_days)
    db.execute(delete(RefreshTokenRecord).where(RefreshTokenRecord.expires_at < datetime.now(timezone.utc)))
    db.add(RefreshTokenRecord(jti=jti, user_id=user.id, expires_at=expires))
    db.flush()
    return create_refresh_token(subject=user.id, extra_claims={"jti": jti})


def _auth_response(db: Session, user: User) -> AuthResponse:
    response = AuthResponse(
        access_token=create_access_token(subject=user.id, extra_claims={"email": user.email}),
        refresh_token=_issue_refresh_token(db, user),
        token_type="bearer",
        user=_build_user_response(user),
    )
    # Commit before answering: get_db's own commit runs only after the response is sent, and the
    # client may use these tokens (which name the new user and refresh-token rows) at once.
    db.commit()
    return response


@router.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    """Register a new user."""
    REGISTER_BY_ADDRESS.check(client_address(request))
    clean_email = payload.email.strip().lower()

    hashed = hash_password(payload.password)  # always hash, so a taken address costs the same time
    if db.execute(select(User).where(User.email == clean_email)).scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account could not be created with these details.",
        )

    user = User(
        email=clean_email,
        hashed_password=hashed,
        full_name=payload.full_name.strip() if payload.full_name else None,
        is_active=True,
    )
    db.add(user)
    db.flush()
    return _auth_response(db, user)


@router.post("/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """Authenticate with email and password to receive JWT credentials."""
    clean_email = payload.email.strip().lower()
    LOGIN_BY_ADDRESS.check(client_address(request))
    LOGIN_BY_ACCOUNT.check(clean_email)
    user = db.execute(select(User).where(User.email == clean_email)).scalar_one_or_none()

    password_ok = verify_password(payload.password, user.hashed_password if user else _DUMMY_HASH)
    if not user or not password_ok:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )
    return _auth_response(db, user)


@router.post("/auth/refresh", response_model=TokenRefreshResponse)
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    """Exchange a refresh token for a new access token and a new refresh token.

    The refresh token is single-use: the exchange deletes it, so a copy replayed later
    (or by a thief after the owner already refreshed) is rejected.
    """
    try:
        token_data = decode_token(payload.refresh_token)
        if token_data.get("token_type") != "refresh":
            raise ValueError("not a refresh token")
        user_id = token_data.get("sub")
        jti = token_data.get("jti")
        if not user_id or not jti:
            raise ValueError("no subject or token id")
        # DELETE ... WHERE jti: of two concurrent exchanges of one token, only one deletes a row.
        consumed = db.execute(
            delete(RefreshTokenRecord).where(
                RefreshTokenRecord.jti == jti, RefreshTokenRecord.user_id == user_id
            )
        ).rowcount
        if consumed != 1:
            raise ValueError("refresh token already used or revoked")
    except Exception as exc:
        logger.debug("Refresh token error: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account no longer active or found.",
        )

    response = TokenRefreshResponse(
        access_token=create_access_token(subject=user.id, extra_claims={"email": user.email}),
        refresh_token=_issue_refresh_token(db, user),
        token_type="bearer",
    )
    db.commit()  # the old token is spent and the new one usable before the client sees it (see _auth_response)
    return response


@router.get("/auth/me", response_model=MeResponse)
def get_me(user: Optional[User] = Depends(get_optional_user)):
    """Current user profile, with a frictionless guest fallback (no token)."""
    if user is not None:
        return MeResponse(**_build_user_response(user).model_dump())

    return MeResponse(
        id="guest-demo",
        email="guest@quantniti.local",
        full_name="Guest Investor",
        created_at="2026-01-01T00:00:00Z",
        is_active=True,
        is_guest=True,
    )


@router.put("/auth/me/persona", response_model=UserResponse)
def save_risk_persona(
    payload: RiskPersonaRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save the onboarding risk persona on the account (guests keep theirs on the device)."""
    user.risk_persona = payload.persona.value
    db.add(user)
    db.commit()
    return _build_user_response(user)
