"""Monitoring API endpoints (MVP on-demand collection and latest-state retrieval)."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_database_manager
from app.db.duckdb import DatabaseManager
from app.schemas.monitoring import (
    LatestTargetState,
    LatestTargetStatesResponse,
    MonitoringCollectRequest,
    MonitoringCollectResponse,
    MonitoringSnapshotsResponse,
)
from app.services.monitoring import MonitoringService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/monitoring", tags=["monitoring"])


def get_monitoring_service(db_manager: DatabaseManager = Depends(get_database_manager)) -> MonitoringService:
    return MonitoringService(db_manager=db_manager)


@router.post("/targets/{target_id}/collect", response_model=MonitoringCollectResponse, summary="Run on-demand monitoring collection for a target")
async def collect_target(
    target_id: str,
    payload: MonitoringCollectRequest | None = None,
    service: MonitoringService = Depends(get_monitoring_service),
) -> MonitoringCollectResponse:
    try:
        req = payload or MonitoringCollectRequest()
        result = service.collect_target(
            target_id,
            domains=req.domains,
            timeout_seconds=req.timeout_seconds or 5,
            source="on_demand",
        )
        if result.get("status") == "not_found":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target not found")
        return MonitoringCollectResponse(**result)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Failed to collect monitoring data for target")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to collect monitoring data")


@router.post("/collect", response_model=dict[str, Any], summary="Run on-demand monitoring collection for multiple targets")
async def collect_many(
    payload: MonitoringCollectRequest | None = None,
    target_ids: list[str] | None = Query(default=None),
    service: MonitoringService = Depends(get_monitoring_service),
) -> dict[str, Any]:
    try:
        req = payload or MonitoringCollectRequest()
        ids = req.target_ids or target_ids
        return service.collect_many(ids, domains=req.domains, timeout_seconds=req.timeout_seconds or 5, source="on_demand")
    except Exception:
        logger.exception("Failed to collect monitoring data for targets")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to collect monitoring data")


@router.get("/targets/{target_id}/latest", response_model=LatestTargetState, summary="Get latest monitoring/supervision state for a target")
async def get_latest_target_state(
    target_id: str,
    service: MonitoringService = Depends(get_monitoring_service),
) -> LatestTargetState:
    try:
        state = service.get_latest_target_state(target_id)
        if not state:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target not found")
        return LatestTargetState(**state)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Failed to retrieve latest target monitoring state")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to retrieve latest monitoring state")


@router.get("/latest", response_model=LatestTargetStatesResponse, summary="List latest monitoring/supervision states for targets")
async def list_latest_states(
    target_ids: list[str] | None = Query(default=None),
    service: MonitoringService = Depends(get_monitoring_service),
) -> LatestTargetStatesResponse:
    try:
        states = service.list_latest_states(target_ids=target_ids)
        return LatestTargetStatesResponse(data=[LatestTargetState(**s) for s in states])
    except Exception:
        logger.exception("Failed to retrieve latest monitoring states")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to retrieve latest monitoring states")


@router.get("/snapshots", response_model=MonitoringSnapshotsResponse, summary="List monitoring snapshots (latest first)")
async def list_snapshots(
    target_id: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    service: MonitoringService = Depends(get_monitoring_service),
) -> MonitoringSnapshotsResponse:
    try:
        snapshots = service.list_snapshots(target_id=target_id, limit=limit, offset=offset)
        return MonitoringSnapshotsResponse(data=snapshots, meta={"limit": limit, "offset": offset, "count": len(snapshots)})
    except Exception:
        logger.exception("Failed to list monitoring snapshots")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to list monitoring snapshots")
