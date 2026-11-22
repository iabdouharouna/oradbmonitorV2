"""Cleanup/retention job entrypoints (foundation; MVP disabled by default).

MVP constraints:
- Automatic cleanup/retention is postponed and must not run by default.
- This module provides a safe placeholder entrypoint and documents retention
  intent for future implementation. No destructive operations are performed yet.
"""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


def run_retention_cleanup_job(*, db_manager: Any | None = None, settings: Any | None = None) -> dict[str, Any]:
    """Placeholder retention/cleanup job.

    Returns a skipped summary until retention policies are explicitly approved and
    implemented. Designed to be scheduler-safe and non-destructive by default.
    """
    if db_manager is None:
        logger.warning("Retention cleanup job skipped: database manager unavailable")
        return {"status": "skipped", "reason": "db_manager_unavailable"}

    snapshots_days = getattr(settings, "retention_snapshots_days", None) if settings is not None else None
    alerts_days = getattr(settings, "retention_alerts_days", None) if settings is not None else None
    analyses_days = getattr(settings, "retention_alert_log_analyses_days", None) if settings is not None else None

    logger.info(
        "Retention cleanup job placeholder invoked (no-op). snapshots_days=%s alerts_days=%s analyses_days=%s",
        snapshots_days,
        alerts_days,
        analyses_days,
    )
    return {
        "status": "skipped",
        "reason": "retention_postponed_mvp",
        "applied": False,
        "windows": {
            "snapshots_days": snapshots_days,
            "alerts_days": alerts_days,
            "alert_log_analyses_days": analyses_days,
        },
    }
