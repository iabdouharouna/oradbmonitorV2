"""Alert history and Oracle alert-log analysis schema placeholders."""

from __future__ import annotations

from pydantic import Field

from app.schemas.common import BaseSchema


class AlertEvent(BaseSchema):
    """Placeholder schema for alert history records."""

    id: str | None = Field(default=None, description="Alert identifier.")
    source: str | None = Field(default=None, description="Alert source (e.g. supervision, alert_log).")
    severity: str | None = Field(default=None, description="Alert severity.")
    status: str | None = Field(default=None, description="Alert status (active/resolved/etc.).")
    target_name: str | None = Field(default=None, description="Related target/database name.")
    message: str | None = Field(default=None, description="Alert message/summary.")
    occurred_at: str | None = Field(default=None, description="Event timestamp placeholder.")


class AlertLogAnalysisRequest(BaseSchema):
    """Placeholder schema for on-demand alert.log analysis requests."""

    target_id: str | None = Field(default=None, description="Optional target identifier.")
    content: str | None = Field(default=None, description="Optional pasted alert.log content.")


class AlertLogAnalysisResult(BaseSchema):
    """Placeholder schema for alert.log analysis results."""

    summary: str | None = Field(default=None, description="Analysis summary.")
    findings: list[dict] = Field(default_factory=list, description="Extracted findings placeholder.")
