"""Authentication and user profile REST API routes."""

import logging
import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user, get_optional_user
from app.auth.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.db.models import User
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


def _auth_response(user: User) -> AuthResponse:
    return AuthResponse(
        access_token=create_access_token(subject=user.id, extra_claims={"email": user.email}),
        refresh_token=create_refresh_token(subject=user.id),
        token_type="bearer",
        user=_build_user_response(user),
    )


@router.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Register a new user."""
    clean_email = payload.email.strip().lower()

    if db.execute(select(User).where(User.email == clean_email)).scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account could not be created with these details.",
        )

    user = User(
        email=clean_email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip() if payload.full_name else None,
        is_active=True,
    )
    db.add(user)
    db.commit()
    return _auth_response(user)


@router.post("/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate with email and password to receive JWT credentials."""
    clean_email = payload.email.strip().lower()
    user = db.execute(select(User).where(User.email == clean_email)).scalar_one_or_none()

    if not user or not verify_password(payload.password, user.hashed_password):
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
    return _auth_response(user)


@router.post("/auth/refresh", response_model=TokenRefreshResponse)
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    """Exchange a valid refresh token for a new access token and refresh token."""
    try:
        token_data = decode_token(payload.refresh_token)
        if token_data.get("token_type") != "refresh":
            raise ValueError("not a refresh token")
        user_id = token_data.get("sub")
        if not user_id:
            raise ValueError("no subject")
    except Exception as exc:
        logger.debug("Refresh token error: %s", type(exc).__name__)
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

    return TokenRefreshResponse(
        access_token=create_access_token(subject=user.id, extra_claims={"email": user.email}),
        refresh_token=create_refresh_token(subject=user.id),
        token_type="bearer",
    )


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
