"""Authentication and user-related API schemas (MVP baseline)."""

from __future__ import annotations

from datetime import datetime

from pydantic import Field

from app.schemas.common import BaseSchema


class LoginRequest(BaseSchema):
    """Login request payload for username/password authentication."""

    username: str = Field(min_length=1, max_length=150, description="User identifier.")
    password: str = Field(min_length=1, max_length=512, description="User password (sensitive input).")


class TokenResponse(BaseSchema):
    """Token-bearing authentication response."""

    access_token: str = Field(description="JWT access token.")
    token_type: str = Field(default="bearer", description="Token type.")
    expires_in: int | None = Field(default=None, ge=1, description="Access token lifetime in seconds.")


class UserSummary(BaseSchema):
    """Authenticated user summary/profile fields safe to expose to clients."""

    id: str = Field(description="User identifier.")
    username: str = Field(description="Username.")
    display_name: str | None = Field(default=None, description="Display name.")
    role: str = Field(description="User role.")
    is_active: bool = Field(default=True, description="Account active flag.")
    locale: str | None = Field(default=None, description="Preferred UI locale.")


class AuthUser(UserSummary):
    """Extended authenticated user payload for /me responses."""

    last_login_at: datetime | None = Field(default=None, description="Last login timestamp.")
    created_at: datetime | None = Field(default=None, description="Account creation timestamp.")
    updated_at: datetime | None = Field(default=None, description="Last update timestamp.")


class LoginResponse(BaseSchema):
    """Login response with access token and user summary."""

    access_token: str = Field(description="JWT access token.")
    token_type: str = Field(default="bearer", description="Token type.")
    expires_in: int | None = Field(default=None, ge=1, description="Access token lifetime in seconds.")
    user: UserSummary = Field(description="Authenticated user summary.")


class AuthMessageResponse(BaseSchema):
    """Simple auth action response."""

    message: str = Field(description="Operation result message.")
