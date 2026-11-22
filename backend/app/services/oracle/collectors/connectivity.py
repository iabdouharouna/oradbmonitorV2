"""MVP-safe connectivity collector.

Uses existing thin-mode Oracle connectivity checks (or lightweight validation)
to produce an on-demand snapshot-compatible result. Designed as a placeholder-
compatible collector while full metric collection remains postponed.
"""

from __future__ import annotations

import time

from app.services.oracle.collectors.base import CollectorContext, CollectorDomain, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class ConnectivityCollector(OracleCollector):
    """On-demand connectivity/health placeholder collector."""

    domain = CollectorDomain.CONNECTIVITY

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()

        if not context.password:
            return CollectorResult(
                domain=self.domain.value,
                status="failed",
                collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Mot de passe cible indisponible pour la collecte à la demande.",
                payload={"reachable": False},
                error_code="missing_password",
                error_message="Aucun mot de passe disponible pour exécuter le test de connexion.",
            )

        # Honor per-run timeout by using a dedicated service instance if needed.
        conn_service = self._connection_service
        if getattr(conn_service, "connect_timeout_seconds", None) != max(1, int(context.timeout_seconds)):
            conn_service = OracleConnectionService(
                connect_timeout_seconds=max(1, int(context.timeout_seconds)),
                retry_count=getattr(self._connection_service, "retry_count", 0),
            )

        try:
            result = conn_service.test_connection(
                host=context.host,
                port=context.port,
                service_name=context.service_name,
                username=context.username,
                password=context.password,
                as_sysdba=context.as_sysdba,
            )
            duration_ms = int((time.perf_counter() - started) * 1000)
            if result.success:
                return CollectorResult(
                    domain=self.domain.value,
                    status="success",
                    collected_at=collected_at,
                    duration_ms=result.latency_ms or duration_ms,
                    summary=result.message or "Connexion Oracle réussie.",
                    payload={
                        "reachable": True,
                        "latency_ms": result.latency_ms,
                        "mode": "thin",
                    },
                )
            return CollectorResult(
                domain=self.domain.value,
                status="failed",
                collected_at=collected_at,
                duration_ms=result.latency_ms or duration_ms,
                summary=result.message or "Échec de la connexion Oracle.",
                payload={
                    "reachable": False,
                    "latency_ms": result.latency_ms,
                    "mode": "thin",
                },
                error_code=result.details_code,
                error_message=result.message,
            )
        except Exception:
            # Defensive isolation: never leak secrets or raw internals.
            duration_ms = int((time.perf_counter() - started) * 1000)
            return CollectorResult(
                domain=self.domain.value,
                status="failed",
                collected_at=collected_at,
                duration_ms=duration_ms,
                summary="Erreur inattendue lors de la collecte de connectivité.",
                payload={"reachable": False, "mode": "thin"},
                error_code="collector_unexpected_error",
                error_message="Erreur inattendue lors de la collecte.",
            )
