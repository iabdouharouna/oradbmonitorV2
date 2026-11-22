"""Scheduler domain schema placeholders.

Automated scheduling is postponed; schemas here reserve module organization for
future scheduler configuration and job status APIs.
"""

from __future__ import annotations

from pydantic import Field

from app.schemas.common import BaseSchema


class ScheduledJob(BaseSchema):
    """Placeholder schema for scheduler job definitions."""

    id: str | None = Field(default=None, description="Job identifier.")
    name: str | None = Field(default=None, description="Job name.")
    enabled: bool = Field(default=False, description="Job enabled flag.")
    schedule: str | None = Field(default=None, description="Schedule expression placeholder.")


class SchedulerStatus(BaseSchema):
    """Placeholder schema for scheduler runtime status."""

    enabled: bool = Field(default=False, description="Scheduler enabled state.")
    state: str = Field(default="not_configured", description="Scheduler state placeholder.")
