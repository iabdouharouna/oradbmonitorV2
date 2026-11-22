"""Repository abstractions for DuckDB-backed persistence.

Repositories encapsulate parameterized SQL CRUD/query operations. They should be
used with per-request/per-unit-of-work cursors and explicit transactions.
"""

from app.repositories.alerts import AlertLogAnalysesRepository, AlertsHistoryRepository
from app.repositories.app_meta import AppMetaRepository
from app.repositories.base import BaseRepository
from app.repositories.monitoring import MonitoringSnapshotsRepository
from app.repositories.monitoring_repository import MonitoringRepository
from app.repositories.oracle_targets import OracleTargetsRepository
from app.repositories.settings import AppSettingsRepository
from app.repositories.users import UsersRepository

__all__ = [
    "AlertLogAnalysesRepository",
    "AlertsHistoryRepository",
    "AppMetaRepository",
    "AppSettingsRepository",
    "BaseRepository",
    "MonitoringRepository",
    "MonitoringSnapshotsRepository",
    "OracleTargetsRepository",
    "UsersRepository",
]
