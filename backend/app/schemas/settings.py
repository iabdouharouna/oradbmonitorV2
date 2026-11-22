"""Application settings UI/API schema placeholders."""

from __future__ import annotations

from pydantic import Field

from app.schemas.common import BaseSchema


class MessagingSettings(BaseSchema):
    """Placeholder schema for messaging/SMTP settings (non-secret view)."""

    smtp_enabled: bool = Field(default=False, description="SMTP enabled flag.")
    smtp_host: str | None = Field(default=None, description="SMTP host.")
    smtp_port: int | None = Field(default=None, description="SMTP port.")
    smtp_username: str | None = Field(default=None, description="SMTP username.")
    smtp_tls_mode: str | None = Field(default=None, description="SMTP TLS mode.")
    smtp_from: str | None = Field(default=None, description="Sender address.")
    smtp_to: str | None = Field(default=None, description="Recipient address(es).")


class ApplicationSettings(BaseSchema):
    """Placeholder aggregate settings schema for settings endpoints."""

    messaging: MessagingSettings = Field(default_factory=MessagingSettings)
