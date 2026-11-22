"""Aggregate API router for application endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.auth import router as auth_router
from app.api.health import router as health_router
from app.api.monitoring import router as monitoring_router
from app.api.targets import router as targets_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(targets_router)
api_router.include_router(monitoring_router)

# Future domain routers (alerts, scheduler, settings)
# will be registered here as they are implemented in later subtasks.
