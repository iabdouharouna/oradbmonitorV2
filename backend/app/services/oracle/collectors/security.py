"""Security collector (read-only, sanitized)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, fetch_one, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class SecurityCollector(OracleCollector):
    domain = "security"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter(); collected_at = self.now()
        if not context.password:
            return CollectorResult(domain="security", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Mot de passe cible indisponible pour la collecte.", payload={},
                                   error_code="missing_password", error_message="Aucun mot de passe disponible.")
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            users = fetch_all(conn, """
                SELECT username, account_status, lock_date, expiry_date, created,
                       profile, authentication_type
                FROM dba_users
                ORDER BY username
            """, max_rows=200)
            for u in users:
                for k in ('lock_date','expiry_date','created'):
                    if u.get(k) is not None: u[k] = str(u[k])
            roles = fetch_all(conn, "SELECT role, password_required, authentication_type FROM dba_roles ORDER BY role", max_rows=200)
            syspriv_summary = fetch_one(conn, "SELECT COUNT(*) AS granted_sys_privs FROM dba_sys_privs") or {}
            return CollectorResult(domain="security", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Sécurité collectée.",
                                   payload={"users": users, "roles": roles, "summary": {k:int(v) if isinstance(v,(int,float)) else v for k,v in syspriv_summary.items()}})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="security", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte sécurité.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
