"""Collector abstractions for Oracle target data collection.

Collectors must:
- avoid logging or persisting plaintext secrets
- handle timeouts/errors safely and return sanitized results
- be extensible for future metric domains (post-MVP)
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any


class CollectorDomain(str, Enum):
    """Collection domains (extensible)."""

    CONNECTIVITY = "connectivity"
    INSTANCE = "instance"
    CAPACITY = "capacity"
    SESSIONS = "sessions"
    WAITS = "waits"
    JOBS = "jobs"
    LOCKS = "locks"
    STORAGE = "storage"
    BACKUP = "backup"
    ALERTS = "alerts"
    OBJECTS = "objects"
    SECURITY = "security"
    LICENSES = "licenses"
    PERFORMANCE = "performance"
    LOGGING = "logging"
    RECOMMENDATIONS = "recommendations"


@dataclass(frozen=True)
class CollectorContext:
    """Execution context for a collector run.

    `password` is plaintext in-memory only for point-of-use connectivity/query
    execution and MUST NOT be logged, serialized to snapshots, or returned.
    """

    target_id: str
    host: str
    port: int
    service_name: str
    username: str
    password: str | None = None
    as_sysdba: bool = False
    timeout_seconds: int = 5
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class CollectorResult:
    """Normalized collector result safe for persistence/API exposure."""

    domain: str
    status: str  # success | failed | partial | skipped | not_configured
    collected_at: datetime
    duration_ms: int | None = None
    summary: str | None = None
    payload: dict[str, Any] = field(default_factory=dict)
    error_code: str | None = None
    error_message: str | None = None  # sanitized, non-sensitive

    def to_snapshot_payload(self) -> dict[str, Any]:
        return {
            "domain": self.domain,
            "status": self.status,
            "collected_at": self.collected_at.isoformat(),
            "duration_ms": self.duration_ms,
            "summary": self.summary,
            "payload": self.payload,
            "error": (
                {"code": self.error_code, "message": self.error_message}
                if self.error_code or self.error_message
                else None
            ),
        }


class OracleCollector(ABC):
    """Base interface for on-demand collectors."""

    domain: CollectorDomain | str

    @property
    def domain_name(self) -> str:
        d = self.domain
        return d.value if isinstance(d, Enum) else str(d)

    @abstractmethod
    def collect(self, context: CollectorContext) -> CollectorResult:
        """Collect data for a target/domain and return a sanitized result."""

    @staticmethod
    def now() -> datetime:
        return datetime.now(timezone.utc)
