"""Health and version endpoints."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.config import Settings, get_settings
from app.db.duckdb import DatabaseManager, get_database_manager, ping

logger = logging.getLogger(__name__)

router = APIRouter(tags=["health"])


class LivenessResponse(BaseModel):
    """Liveness probe response."""

    status: str = Field(default="ok", description="Service liveness status.")


class ReadinessResponse(BaseModel):
    """Readiness probe response."""

    status: str = Field(default="ready", description="Service readiness status.")
    checks: dict[str, str] = Field(
        default_factory=dict,
        description="Per-dependency readiness checks.",
    )


class VersionResponse(BaseModel):
    """Application version metadata response (non-sensitive)."""

    name: str = Field(description="Application name.")
    version: str = Field(description="Application version.")
    environment: str = Field(description="Runtime environment name.")


@router.get("/health/live", response_model=LivenessResponse, summary="Liveness probe")
async def liveness() -> LivenessResponse:
    """Return liveness status for process health checks."""
    return LivenessResponse(status="ok")


@router.get("/health/ready", response_model=ReadinessResponse, summary="Readiness probe")
async def readiness(
    db_manager: DatabaseManager = Depends(get_database_manager),
) -> ReadinessResponse:
    """Return readiness status with basic dependency checks.

    Database check performs a lightweight query on a temporary cursor when the
    database manager is initialized. Failures are reported without exposing
    sensitive/internal details.
    """
    db_status = "not_initialized"
    if db_manager.is_initialized:
        try:
            with db_manager.cursor() as cursor:
                db_status = "ok" if ping(cursor) else "error"
        except Exception:
            logger.warning("Database readiness check failed")
            db_status = "error"

    checks = {
        "database": db_status,
        "scheduler": "not_configured",
        "oracle": "not_configured",
    }
    overall = "ready" if db_status == "ok" else "degraded"
    return ReadinessResponse(status=overall, checks=checks)


@router.get("/version", response_model=VersionResponse, summary="Application version")
async def version(settings: Settings = Depends(get_settings)) -> VersionResponse:
    """Return non-sensitive application version metadata."""
    metadata = settings.safe_metadata()
    return VersionResponse(**metadata)
