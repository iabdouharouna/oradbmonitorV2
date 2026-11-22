"""Oracle target/connection API schemas (MVP foundation)."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import Field

from app.schemas.common import BaseSchema, PaginatedResponse


class TargetBase(BaseSchema):
    """Base fields for an Oracle target/connection definition."""

    name: str = Field(min_length=1, max_length=200, description="Connection display name.")
    host: str = Field(min_length=1, max_length=255, description="Oracle host/IP address.")
    port: int = Field(default=1521, ge=1, le=65535, description="Oracle listener port.")
    service_name: str = Field(min_length=1, max_length=255, description="Oracle service name.")
    username: str = Field(min_length=1, max_length=128, description="Oracle username.")
    environment: str | None = Field(default=None, max_length=50, description="Environment label (dev/test/prod).")
    as_sysdba: bool = Field(default=False, description="Connect with SYSDBA role (if supported).")
    description: str | None = Field(default=None, max_length=1000, description="Optional target description.")


class TargetCreateRequest(TargetBase):
    """Request schema for target creation/enrollment."""

    password: str = Field(min_length=1, description="Oracle password (sensitive input, never returned).")
    keep_in_inventory: bool = Field(default=True, description="UI option placeholder (kept for contract alignment).")


class TargetUpdateRequest(BaseSchema):
    """Partial update schema for an enrolled target."""

    name: str | None = Field(default=None, min_length=1, max_length=200)
    host: str | None = Field(default=None, min_length=1, max_length=255)
    port: int | None = Field(default=None, ge=1, le=65535)
    service_name: str | None = Field(default=None, min_length=1, max_length=255)
    username: str | None = Field(default=None, min_length=1, max_length=128)
    environment: str | None = Field(default=None, max_length=50)
    as_sysdba: bool | None = Field(default=None)
    description: str | None = Field(default=None, max_length=1000)
    password: str | None = Field(default=None, min_length=1, description="New Oracle password (sensitive input).")


class TargetSummary(TargetBase):
    """Target summary/detail response (non-secret)."""

    id: str = Field(description="Target identifier.")
    supervision_status: str | None = Field(default="unknown", description="Supervision/status placeholder.")
    status: str | None = Field(default=None, description="Raw stored status value.")
    last_checked_at: datetime | str | None = Field(default=None, description="Last check timestamp placeholder.")
    last_test_status: str | None = Field(default=None, description="Last connection test status.")
    last_tested_at: datetime | str | None = Field(default=None, description="Last connection test timestamp.")
    last_test_error: str | None = Field(default=None, description="Sanitized last test error summary.")
    collecte_status: str | None = Field(default="not_configured", description="Collection placeholder status (MVP).")
    score: float | int | None = Field(default=None, description="Placeholder score (metrics postponed).")
    created_at: datetime | str | None = Field(default=None)
    updated_at: datetime | str | None = Field(default=None)


class TargetListResponse(BaseSchema):
    """List response for targets."""

    data: list[TargetSummary] = Field(default_factory=list)


class TargetConnectionTestRequest(BaseSchema):
    """Transient/pre-save or explicit connection test request."""

    target_id: str | None = Field(default=None, description="Saved target ID (optional).")
    host: str | None = Field(default=None, min_length=1, max_length=255)
    port: int | None = Field(default=1521, ge=1, le=65535)
    service_name: str | None = Field(default=None, min_length=1, max_length=255)
    username: str | None = Field(default=None, min_length=1, max_length=128)
    password: str | None = Field(default=None, min_length=1, description="Sensitive password for transient test.")
    as_sysdba: bool = Field(default=False)


class TargetConnectionTestResponse(BaseSchema):
    """Connection test result response."""

    success: bool = Field(description="Whether the connection test succeeded.")
    status: str = Field(description="Test status (success/failed).")
    message: str | None = Field(default=None, description="Sanitized user-facing message.")
    details_code: str | None = Field(default=None, description="Non-sensitive error/result code.")
    latency_ms: int | None = Field(default=None, ge=0)
    tested_at: datetime | str | None = Field(default=None)
    target: TargetSummary | None = Field(default=None, description="Updated target summary when testing a saved target.")


class TargetDeleteResponse(BaseSchema):
    """Delete operation response."""

    deleted: bool = Field(default=True)
    id: str = Field(description="Deleted target identifier.")
