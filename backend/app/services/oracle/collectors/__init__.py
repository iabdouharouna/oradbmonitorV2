"""Oracle collector interfaces and MVP-safe collector implementations.

MVP scope note: automatic Oracle metric collection is postponed. Collectors here
provide extensible, on-demand/manual-safe interfaces and lightweight collection
(e.g. connectivity/health placeholders) without requiring full metric pipelines.
"""

from app.services.oracle.collectors.base import (
    CollectorContext,
    CollectorDomain,
    CollectorResult,
    OracleCollector,
)
from app.services.oracle.collectors.connectivity import ConnectivityCollector
from app.services.oracle.collectors.registry import CollectorRegistry, default_collector_registry

__all__ = [
    "CollectorContext",
    "CollectorDomain",
    "CollectorResult",
    "ConnectivityCollector",
    "CollectorRegistry",
    "OracleCollector",
    "default_collector_registry",
]
