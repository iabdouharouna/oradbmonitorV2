"""Oracle targets API endpoints (MVP foundation)."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_database_manager
from app.db.duckdb import DatabaseManager
from app.schemas.targets import (
    TargetConnectionTestRequest,
    TargetConnectionTestResponse,
    TargetCreateRequest,
    TargetDeleteResponse,
    TargetListResponse,
    TargetSummary,
    TargetUpdateRequest,
)
from app.services.oracle import OracleConnectionService, OracleTargetService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/targets", tags=["targets"])


def get_target_service(
    db_manager: DatabaseManager = Depends(get_database_manager),
) -> OracleTargetService:
    # Service instances are lightweight wrappers; connection timeout defaults can
    # be made configurable via settings in a later refinement.
    return OracleTargetService(
        db_manager=db_manager,
        connection_service=OracleConnectionService(connect_timeout_seconds=5, retry_count=0),
    )


@router.get("", response_model=TargetListResponse, summary="List enrolled Oracle targets")
async def list_targets(service: OracleTargetService = Depends(get_target_service)) -> TargetListResponse:
    try:
        targets = service.list_targets()
        return TargetListResponse(data=[TargetSummary(**t) for t in targets])
    except Exception:
        logger.exception("Failed to list targets")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to list targets")


@router.post("", response_model=TargetSummary, status_code=status.HTTP_201_CREATED, summary="Register/enroll an Oracle target")
async def create_target(
    payload: TargetCreateRequest,
    service: OracleTargetService = Depends(get_target_service),
) -> TargetSummary:
    try:
        record = service.create_target(payload.model_dump(exclude_none=True))
        return TargetSummary(**record)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception:
        logger.exception("Failed to create target")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create target")


@router.get("/{target_id}", response_model=TargetSummary, summary="Get an Oracle target by id")
async def get_target(target_id: str, service: OracleTargetService = Depends(get_target_service)) -> TargetSummary:
    try:
        record = service.get_target(target_id)
        if not record:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target not found")
        return TargetSummary(**record)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Failed to get target")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to get target")


@router.put("/{target_id}", response_model=TargetSummary, summary="Update an Oracle target")
async def update_target(
    target_id: str,
    payload: TargetUpdateRequest,
    service: OracleTargetService = Depends(get_target_service),
) -> TargetSummary:
    try:
        record = service.update_target(target_id, payload.model_dump(exclude_unset=True, exclude_none=True))
        if not record:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target not found")
        return TargetSummary(**record)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except HTTPException:
        raise
    except Exception:
        logger.exception("Failed to update target")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to update target")


@router.delete("/{target_id}", response_model=TargetDeleteResponse, summary="Delete an Oracle target")
async def delete_target(target_id: str, service: OracleTargetService = Depends(get_target_service)) -> TargetDeleteResponse:
    try:
        deleted = service.delete_target(target_id)
        if not deleted:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target not found")
        return TargetDeleteResponse(deleted=True, id=target_id)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Failed to delete target")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to delete target")


@router.post("/test-connection", response_model=TargetConnectionTestResponse, summary="Test Oracle connectivity (transient/pre-save)")
async def test_connection_transient(
    payload: TargetConnectionTestRequest,
    service: OracleTargetService = Depends(get_target_service),
) -> TargetConnectionTestResponse:
    # If target_id is provided, prefer saved-target test for consistency.
    if payload.target_id:
        result, target = service.test_saved_target(payload.target_id)
        if result is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target not found")
        return TargetConnectionTestResponse(
            success=result.success,
            status=result.status,
            message=result.message,
            details_code=result.details_code,
            latency_ms=result.latency_ms,
            tested_at=datetime.now(timezone.utc),
            target=TargetSummary(**target) if target else None,
        )

    try:
        result = service.test_transient_connection(payload.model_dump(exclude_none=True))
        return TargetConnectionTestResponse(
            success=result.success,
            status=result.status,
            message=result.message,
            details_code=result.details_code,
            latency_ms=result.latency_ms,
            tested_at=datetime.now(timezone.utc),
            target=None,
        )
    except Exception:
        logger.exception("Failed to test transient Oracle connection")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to test connection")


@router.post("/{target_id}/test-connection", response_model=TargetConnectionTestResponse, summary="Test connectivity for a saved target")
async def test_connection_saved(
    target_id: str,
    service: OracleTargetService = Depends(get_target_service),
) -> TargetConnectionTestResponse:
    try:
        result, target = service.test_saved_target(target_id)
        if result is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target not found")
        return TargetConnectionTestResponse(
            success=result.success,
            status=result.status,
            message=result.message,
            details_code=result.details_code,
            latency_ms=result.latency_ms,
            tested_at=datetime.now(timezone.utc),
            target=TargetSummary(**target) if target else None,
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("Failed to test saved target connection")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to test connection")
