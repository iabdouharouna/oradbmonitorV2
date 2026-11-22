"""APScheduler integration foundation for FastAPI (MVP-safe).

MVP constraints:
- Scheduled collection and retention are postponed.
- This module provides lifecycle/config wiring only: scheduler remains disabled by
  default and no automatic collection/retention jobs are registered/started unless
  explicitly enabled via configuration.
- Implementation is lazy/guarded so environments without APScheduler installed can
  still run the app with scheduling disabled.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any

from app.core.config import Settings

logger = logging.getLogger(__name__)


@dataclass
class SchedulerRuntimeState:
    """Lightweight runtime status for observability and debugging."""

    library_available: bool = False
    enabled: bool = False
    started: bool = False
    timezone: str = "UTC"
    registered_jobs: list[str] = field(default_factory=list)
    skipped_reason: str | None = None
    last_error: str | None = None

    def as_dict(self) -> dict[str, Any]:
        return {
            "library_available": self.library_available,
            "enabled": self.enabled,
            "started": self.started,
            "timezone": self.timezone,
            "registered_jobs": list(self.registered_jobs),
            "skipped_reason": self.skipped_reason,
            "last_error": self.last_error,
        }


class SchedulerManager:
    """Manages optional APScheduler lifecycle with safe defaults.

    - Disabled by default (no start, no job registration).
    - Idempotent startup/shutdown.
    - Does not raise on missing APScheduler when disabled.
    """

    def __init__(self, settings: Settings, *, db_manager: Any | None = None) -> None:
        self._settings = settings
        self._db_manager = db_manager
        self._scheduler: Any | None = None
        self.state = SchedulerRuntimeState(
            enabled=bool(getattr(settings, "scheduler_enabled", False)),
            timezone=str(getattr(settings, "scheduler_timezone", "UTC") or "UTC"),
        )

    @property
    def scheduler(self) -> Any | None:
        return self._scheduler

    def is_running(self) -> bool:
        scheduler = self._scheduler
        if scheduler is None:
            return False
        running = getattr(scheduler, "running", False)
        return bool(running)

    def _import_scheduler_class(self):
        try:
            from apscheduler.schedulers.asyncio import AsyncIOScheduler  # type: ignore

            self.state.library_available = True
            return AsyncIOScheduler
        except Exception as exc:  # pragma: no cover - environment dependent
            self.state.library_available = False
            self.state.last_error = f"apscheduler_unavailable: {exc.__class__.__name__}"
            logger.info("APScheduler not available; scheduler foundation remains inactive (%s)", exc.__class__.__name__)
            return None

    def _build_scheduler(self):
        scheduler_cls = self._import_scheduler_class()
        if scheduler_cls is None:
            return None

        job_defaults = {
            "coalesce": bool(getattr(self._settings, "scheduler_coalesce", True)),
            "max_instances": int(getattr(self._settings, "scheduler_max_instances", 1)),
            "misfire_grace_time": int(getattr(self._settings, "scheduler_misfire_grace_time_seconds", 60)),
        }
        scheduler = scheduler_cls(timezone=self.state.timezone, job_defaults=job_defaults)
        return scheduler

    def _register_jobs_if_enabled(self) -> None:
        """Register future jobs only when explicitly enabled.

        MVP default: both monitoring and retention jobs remain disabled, so this
        method intentionally registers nothing.
        """
        if self._scheduler is None:
            return

        monitoring_enabled = bool(getattr(self._settings, "monitoring_job_enabled", False))
        retention_enabled = bool(getattr(self._settings, "retention_job_enabled", False))

        if not (monitoring_enabled or retention_enabled):
            logger.info("Scheduler started without automatic jobs (monitoring/retention disabled by configuration)")
            return

        # Lazy imports to keep scheduler foundation decoupled and safe by default.
        from app.jobs.monitoring_jobs import run_monitoring_collection_job
        from app.jobs.cleanup_jobs import run_retention_cleanup_job

        if monitoring_enabled:
            interval = int(getattr(self._settings, "monitoring_job_interval_seconds", 300))
            timeout = int(getattr(self._settings, "monitoring_job_timeout_seconds", 5))
            self._scheduler.add_job(
                run_monitoring_collection_job,
                trigger="interval",
                seconds=interval,
                id="monitoring_collection",
                replace_existing=True,
                kwargs={"db_manager": self._db_manager, "settings": self._settings, "timeout_seconds": timeout},
            )
            self.state.registered_jobs.append("monitoring_collection")
            logger.warning(
                "Monitoring collection job registered (explicitly enabled). interval=%ss timeout=%ss",
                interval,
                timeout,
            )

        if retention_enabled:
            interval = int(getattr(self._settings, "retention_job_interval_seconds", 86400))
            self._scheduler.add_job(
                run_retention_cleanup_job,
                trigger="interval",
                seconds=interval,
                id="retention_cleanup",
                replace_existing=True,
                kwargs={"db_manager": self._db_manager, "settings": self._settings},
            )
            self.state.registered_jobs.append("retention_cleanup")
            logger.warning("Retention cleanup job registered (explicitly enabled). interval=%ss", interval)

    def startup(self) -> SchedulerRuntimeState:
        """Start scheduler if explicitly enabled. Safe no-op by default."""
        if self.is_running():
            self.state.started = True
            return self.state

        if not bool(getattr(self._settings, "scheduler_enabled", False)):
            self.state.enabled = False
            self.state.started = False
            self.state.skipped_reason = "disabled_by_configuration"
            logger.info("Scheduler disabled by configuration (MVP default); no jobs started")
            return self.state

        self.state.enabled = True
        scheduler = self._build_scheduler()
        if scheduler is None:
            self.state.started = False
            self.state.skipped_reason = "apscheduler_unavailable"
            logger.warning("Scheduler enabled in config but APScheduler is unavailable; continuing without scheduler")
            return self.state

        self._scheduler = scheduler
        try:
            self._register_jobs_if_enabled()
            self._scheduler.start()
            self.state.started = True
            self.state.skipped_reason = None
            logger.info(
                "Scheduler started (timezone=%s, jobs=%s)",
                self.state.timezone,
                ",".join(self.state.registered_jobs) if self.state.registered_jobs else "none",
            )
        except Exception as exc:  # pragma: no cover - runtime/environment dependent
            self.state.started = False
            self.state.last_error = f"startup_failed: {exc.__class__.__name__}"
            self.state.skipped_reason = "startup_failed"
            logger.exception("Scheduler startup failed; continuing without scheduler")
            self._scheduler = None
        return self.state

    def shutdown(self) -> None:
        """Shutdown scheduler if running (idempotent)."""
        scheduler = self._scheduler
        if scheduler is None:
            self.state.started = False
            return

        try:
            running = bool(getattr(scheduler, "running", False))
            if running:
                wait = bool(getattr(self._settings, "scheduler_shutdown_wait", True))
                scheduler.shutdown(wait=wait)
                logger.info("Scheduler shutdown complete (wait=%s)", wait)
        except Exception:  # pragma: no cover - runtime/environment dependent
            logger.exception("Scheduler shutdown encountered an error")
        finally:
            self.state.started = False
            self._scheduler = None


def init_scheduler_runtime(app: Any, settings: Settings, *, db_manager: Any | None = None) -> SchedulerManager:
    """Create and attach scheduler manager to app state (without starting)."""
    manager = SchedulerManager(settings, db_manager=db_manager)
    app.state.scheduler_manager = manager
    app.state.scheduler_runtime_state = manager.state
    return manager


def startup_scheduler(app: Any, settings: Settings, *, db_manager: Any | None = None) -> SchedulerRuntimeState:
    """Initialize and start scheduler according to settings (safe no-op by default)."""
    manager = getattr(app.state, "scheduler_manager", None)
    if manager is None:
        manager = init_scheduler_runtime(app, settings, db_manager=db_manager)
    else:
        # Refresh db_manager reference if provided later in lifecycle.
        if db_manager is not None:
            manager._db_manager = db_manager
    state = manager.startup()
    app.state.scheduler_runtime_state = manager.state
    return state


def shutdown_scheduler(app: Any) -> None:
    """Shutdown scheduler attached to app state, if any."""
    manager = getattr(app.state, "scheduler_manager", None)
    if manager is None:
        return
    manager.shutdown()
    app.state.scheduler_runtime_state = getattr(manager, "state", None)
