"""Collector registry for on-demand collection domains."""

from __future__ import annotations

from app.services.oracle.collectors.alerts import AlertsCollector
from app.services.oracle.collectors.backup import BackupCollector
from app.services.oracle.collectors.base import CollectorDomain, OracleCollector
from app.services.oracle.collectors.capacity import CapacityCollector
from app.services.oracle.collectors.connectivity import ConnectivityCollector
from app.services.oracle.collectors.instance import InstanceCollector
from app.services.oracle.collectors.jobs import JobsCollector
from app.services.oracle.collectors.licenses import LicensesCollector
from app.services.oracle.collectors.locks import LocksCollector
from app.services.oracle.collectors.logging import LoggingCollector
from app.services.oracle.collectors.objects import ObjectsCollector
from app.services.oracle.collectors.performance import PerformanceCollector
from app.services.oracle.collectors.recommendations import RecommendationsCollector
from app.services.oracle.collectors.security import SecurityCollector
from app.services.oracle.collectors.sessions import SessionsCollector
from app.services.oracle.collectors.storage import StorageCollector
from app.services.oracle.collectors.waits import WaitsCollector


class CollectorRegistry:
    """Simple in-memory collector registry (extensible)."""

    def __init__(self) -> None:
        self._collectors: dict[str, OracleCollector] = {}

    def register(self, collector: OracleCollector) -> None:
        name = collector.domain.value if hasattr(collector.domain, "value") else str(collector.domain)
        self._collectors[name] = collector

    def get(self, domain: str) -> OracleCollector | None:
        return self._collectors.get(domain)

    def list_domains(self) -> list[str]:
        return sorted(self._collectors.keys())

    def resolve(self, domains: list[str] | None = None) -> list[OracleCollector]:
        if not domains:
            return [self._collectors[k] for k in self.list_domains()]
        resolved: list[OracleCollector] = []
        for domain in domains:
            collector = self.get(domain)
            if collector is not None:
                resolved.append(collector)
        return resolved


def default_collector_registry() -> CollectorRegistry:
    registry = CollectorRegistry()
    for collector in (
        ConnectivityCollector(),
        InstanceCollector(),
        CapacityCollector(),
        SessionsCollector(),
        WaitsCollector(),
        JobsCollector(),
        LocksCollector(),
        StorageCollector(),
        BackupCollector(),
        AlertsCollector(),
        ObjectsCollector(),
        SecurityCollector(),
        LicensesCollector(),
        PerformanceCollector(),
        LoggingCollector(),
        RecommendationsCollector(),
    ):
        registry.register(collector)
    return registry


__all__ = ["CollectorRegistry", "default_collector_registry", "CollectorDomain"]
