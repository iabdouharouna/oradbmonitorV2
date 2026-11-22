"""Application settings and configuration loading.

Settings are loaded from environment variables (with optional `.env` support)
using Pydantic v2 and pydantic-settings. Sensitive values use `SecretStr` and
must never be hardcoded or logged.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application settings sourced from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # --- Application ---
    app_env: str = Field(default="development", description="Runtime environment name.")
    app_debug: bool = Field(default=False, description="Enable debug-oriented behavior.")
    app_name: str = Field(default="oradbmon", description="Application display name.")
    app_version: str = Field(default="0.1.0", description="Application version string.")

    # --- API / networking ---
    api_host: str = Field(default="0.0.0.0", description="API bind host.")
    api_port: int = Field(default=8000, ge=1, le=65535, description="API bind port.")
    api_base_path: str = Field(default="/api", description="Base path for API routes.")
    cors_origins: str = Field(
        default="http://localhost:5173",
        description="Comma-separated list of allowed CORS origins.",
    )
    cors_allow_credentials: bool = Field(
        default=True,
        description="Allow credentials in CORS responses (avoid wildcard origins).",
    )

    # --- Storage ---
    database_path: str = Field(
        default="./data/oradbmon.duckdb",
        description="Filesystem path for DuckDB database file.",
    )

    # --- Auth / JWT (sensitive) ---
    jwt_secret_key: SecretStr = Field(
        default=SecretStr(""),
        description="JWT signing secret (must be provided via environment in real use).",
    )
    jwt_algorithm: str = Field(default="HS256", description="JWT signing algorithm.")
    jwt_access_token_expire_minutes: int = Field(
        default=60,
        ge=1,
        description="Access token expiration in minutes.",
    )

    # --- Encryption (Fernet, sensitive) ---
    fernet_key: SecretStr = Field(
        default=SecretStr(""),
        description="Fernet key for encrypting sensitive stored values.",
    )

    # --- Bootstrap/admin placeholders (sensitive password) ---
    initial_admin_username: str = Field(
        default="admin",
        description="Initial admin username placeholder for future bootstrap flows.",
    )
    initial_admin_password: SecretStr = Field(
        default=SecretStr(""),
        description="Initial admin password placeholder (set via environment).",
    )

    # --- SMTP / messaging placeholders (sensitive password) ---
    smtp_enabled: bool = Field(default=False, description="Enable SMTP messaging features.")
    smtp_host: str = Field(default="", description="SMTP server host.")
    smtp_port: int = Field(default=587, ge=1, le=65535, description="SMTP server port.")
    smtp_username: str = Field(default="", description="SMTP username.")
    smtp_password: SecretStr = Field(
        default=SecretStr(""),
        description="SMTP password (sensitive).",
    )
    smtp_tls_mode: str = Field(default="auto", description="SMTP TLS mode placeholder.")
    smtp_from: str = Field(default="", description="Default sender email address.")
    smtp_to: str = Field(default="", description="Default recipient(s) placeholder.")

    # --- Scheduler foundation (MVP: disabled by default, no auto jobs/retention) ---
    scheduler_enabled: bool = Field(
        default=False,
        description="Enable APScheduler runtime. Disabled by default for MVP (postponed).",
    )
    scheduler_timezone: str = Field(
        default="UTC",
        description="Scheduler timezone (IANA name recommended, e.g. UTC).",
    )
    scheduler_shutdown_wait: bool = Field(
        default=True,
        description="Wait for running jobs on shutdown when scheduler is enabled.",
    )
    scheduler_misfire_grace_time_seconds: int = Field(
        default=60,
        ge=1,
        description="Default misfire grace time in seconds for future scheduled jobs.",
    )
    scheduler_max_instances: int = Field(
        default=1,
        ge=1,
        description="Default max concurrent instances per job (1 prevents overlap).",
    )
    scheduler_coalesce: bool = Field(
        default=True,
        description="Coalesce missed runs into one when jobs are eventually enabled.",
    )

    # --- Future jobs (keep disabled by default in MVP) ---
    monitoring_job_enabled: bool = Field(
        default=False,
        description="Enable periodic monitoring collection job (postponed; keep false).",
    )
    monitoring_job_interval_seconds: int = Field(
        default=300,
        ge=30,
        description="Monitoring collection interval in seconds (used only if job enabled).",
    )
    monitoring_job_timeout_seconds: int = Field(
        default=5,
        ge=1,
        le=60,
        description="Per-target collection timeout budget hint for future monitoring job runs.",
    )
    retention_job_enabled: bool = Field(
        default=False,
        description="Enable periodic cleanup/retention job (postponed; keep false).",
    )
    retention_job_interval_seconds: int = Field(
        default=86400,
        ge=300,
        description="Cleanup/retention job interval in seconds (used only if job enabled).",
    )
    retention_snapshots_days: int = Field(
        default=30,
        ge=1,
        description="Retention window for monitoring snapshots in days (future use).",
    )
    retention_alerts_days: int = Field(
        default=90,
        ge=1,
        description="Retention window for alert history in days (future use).",
    )
    retention_alert_log_analyses_days: int = Field(
        default=90,
        ge=1,
        description="Retention window for alert log analyses in days (future use).",
    )

    @field_validator("api_base_path")
    @classmethod
    def normalize_api_base_path(cls, value: str) -> str:
        """Normalize API base path to a leading-slash, non-trailing-slash form."""
        normalized = (value or "/api").strip()
        if not normalized.startswith("/"):
            normalized = f"/{normalized}"
        return normalized.rstrip("/") or "/api"

    @property
    def cors_origins_list(self) -> list[str]:
        """Return configured CORS origins as a cleaned list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    def safe_metadata(self) -> dict[str, Any]:
        """Return non-sensitive metadata suitable for diagnostics/version endpoints."""
        return {
            "name": self.app_name,
            "version": self.app_version,
            "environment": self.app_env,
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
