"""Instance/database identity collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class InstanceCollector(OracleCollector):
    domain = "instance"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()
        if not context.password:
            return CollectorResult(
                domain="instance",
                status="failed",
                collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Mot de passe cible indisponible pour la collecte.",
                payload={},
                error_code="missing_password",
                error_message="Aucun mot de passe disponible pour exécuter la collecte.",
            )
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            inst = fetch_one(
                conn,
                """
                SELECT i.instance_name, i.host_name, i.version, i.version_full, i.status,
                       i.database_status, i.instance_role, i.startup_time, i.edition,
                       d.db_unique_name, d.name AS db_name, d.open_mode, d.log_mode,
                       d.database_role, d.platform_name, d.cdb
                FROM v$instance i
                CROSS JOIN v$database d
                """,
            ) or {}
            # normalize types for JSON
            for k in ("startup_time",):
                if inst.get(k) is not None:
                    inst[k] = str(inst.get(k))
            duration_ms = int((time.perf_counter() - started) * 1000)
            return CollectorResult(
                domain="instance",
                status="success",
                collected_at=collected_at,
                duration_ms=duration_ms,
                summary="Informations instance/base collectées.",
                payload={"instance": inst},
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(
                domain="instance",
                status="failed",
                collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Échec collecte instance/base.",
                payload={},
                error_code=code,
                error_message=msg,
            )
        finally:
            try:
                if conn is not None:
                    conn.close()
            except Exception:
                pass
