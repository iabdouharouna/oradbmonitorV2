"""Monitoring job entrypoints (foundation; MVP disabled by default).

These functions are designed for future scheduler integration. In MVP, automatic
monitoring collection remains postponed and must not run by default.
"""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


def run_monitoring_collection_job(
    *,
    db_manager: Any | None = None,
    settings: Any | None = None,
    timeout_seconds: int = 5,
    target_ids: list[str] | None = None,
) -> dict[str, Any]:
    """Run on-demand-style monitoring collection as a future scheduled job.

    Safety notes:
    - Intended for single-process scheduler usage with embedded DuckDB.
    - Per-target isolation is delegated to MonitoringService.collect_many.
    - Exceptions are caught and logged without secrets; returns a summary dict.
    """
    if db_manager is None:
        logger.warning("Monitoring job skipped: database manager unavailable")
        return {"status": "skipped", "reason": "db_manager_unavailable"}

    try:
        from app.services.monitoring import MonitoringService

        service = MonitoringService(db_manager=db_manager)
        result = service.collect_many(target_ids, timeout_seconds=int(timeout_seconds), source="scheduled_foundation")
        logger.info(
            "Monitoring job completed (status=%s, total=%s)",
            result.get("status"),
            (result.get("summary") or {}).get("total"),
        )
        return result
    except Exception:
        logger.exception("Monitoring job failed with unexpected error")
        return {"status": "failed", "reason": "unexpected_error"}
