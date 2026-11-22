"""Collector registry for on-demand MVP collection domains."""

from __future__ import annotations

from app.services.oracle.collectors.base import CollectorDomain, OracleCollector
from app.services.oracle.collectors.connectivity import ConnectivityCollector


class CollectorRegistry:
    """Simple in-memory collector registry (extensible)."""

    def __init__(self) -> None:
        self._collectors: dict[str, OracleCollector] = {}

    def register(self, collector: OracleCollector) -> None:
        self._collectors[collector.domain.value] = collector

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
    registry.register(ConnectivityCollector())
    return registry


__all__ = ["CollectorRegistry", "default_collector_registry", "CollectorDomain"]
