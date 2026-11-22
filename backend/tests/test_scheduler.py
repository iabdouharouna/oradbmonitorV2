from __future__ import annotations

import asyncio

from cryptography.fernet import Fernet

from app.core.config import Settings
from app.core.scheduler import SchedulerManager


def _settings(tmp_path, **overrides):
    base = dict(
        database_path=str(tmp_path / "sched.duckdb"),
        jwt_secret_key="test-jwt-secret-key-0123456789",
        fernet_key=Fernet.generate_key().decode(),
        scheduler_enabled=False,
        scheduler_timezone="UTC",
        scheduler_shutdown_wait=False,
        monitoring_job_enabled=False,
        retention_job_enabled=False,
    )
    base.update(overrides)
    return Settings(**base)


def test_scheduler_disabled_by_default_no_jobs_started(tmp_path):
    manager = SchedulerManager(_settings(tmp_path, scheduler_enabled=False))
    state = manager.startup()
    try:
        assert state.enabled is False
        assert state.started is False
        assert state.registered_jobs == []
        assert state.skipped_reason == "disabled_by_configuration"
    finally:
        manager.shutdown()


def test_scheduler_enabled_with_postponed_jobs_disabled_registers_no_jobs(tmp_path):
    manager = SchedulerManager(
        _settings(
            tmp_path,
            scheduler_enabled=True,
            monitoring_job_enabled=False,
            retention_job_enabled=False,
        )
    )

    async def _run():
        state = manager.startup()
        manager.shutdown()
        return state

    state = asyncio.run(_run())
    # APScheduler may or may not start in some minimal environments, but postponed jobs must never auto-register.
    assert state.registered_jobs == []
    if state.library_available:
        # In normal env with apscheduler installed, startup should be clean and jobless.
        assert state.last_error is None
