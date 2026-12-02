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
            # Barème Deynao (maquette13 view13) : defpwd / inactifs / audit / MDP / pouvoir.
            defpwd = fetch_one(conn, "SELECT COUNT(*) AS n FROM dba_users_with_defpwd") or {}
            # Deynao "Comptes" uses dormant/never-logged-in semantics (evidence P1: 1/9 => 30/30),
            # not "no active v$session now" (which is noisy).
            inactive = fetch_one(conn, """
                SELECT COUNT(*) AS n
                FROM dba_users u
                WHERE u.account_status = 'OPEN'
                  AND NVL(u.oracle_maintained, 'N') = 'N'
                  AND u.last_login IS NULL
                  AND u.created < SYSDATE - 30
            """) or {}
            open_count_row = fetch_one(conn, """
                SELECT COUNT(*) AS n
                FROM dba_users u
                WHERE u.account_status = 'OPEN'
                  AND NVL(u.oracle_maintained, 'N') = 'N'
            """) or {}
            audit = fetch_one(conn, """
                SELECT MAX(CASE WHEN name = 'audit_trail' THEN value END) AS audit_trail,
                       MAX(CASE WHEN name = 'audit_sys_operations' THEN value END) AS audit_sysops
                FROM v$parameter WHERE name IN ('audit_trail', 'audit_sys_operations')
            """) or {}
            profile = fetch_one(conn, """
                SELECT MAX(CASE WHEN resource_name = 'VERIFY_FUNCTION' THEN limit END) AS verify_function,
                       MAX(CASE WHEN resource_name = 'PASSWORD_LIFE_TIME' THEN TO_CHAR(limit) END) AS password_life_time,
                       MAX(CASE WHEN resource_name = 'FAILED_LOGIN_ATTEMPTS' THEN TO_CHAR(limit) END) AS failed_login_attempts
                FROM dba_profiles WHERE profile = 'DEFAULT'
            """) or {}
            unified = fetch_one(conn, """
                SELECT COUNT(*) AS n FROM audit_unified_enabled_policies WHERE enabled_option = 'BY USER'
            """) or {}
            try:
                unified_any = fetch_one(conn, "SELECT COUNT(*) AS n FROM audit_unified_enabled_policies") or {}
            except Exception:
                unified_any = {}
            elevated = fetch_one(conn, """
                SELECT COUNT(DISTINCT rp.grantee) AS n
                FROM dba_role_privs rp
                JOIN dba_users u ON u.username = rp.grantee
                WHERE rp.granted_role IN ('DBA','IMP_FULL_DATABASE','EXP_FULL_DATABASE',
                               'DATAPUMP_IMP_FULL_DATABASE','DATAPUMP_EXP_FULL_DATABASE')
                  AND NVL(u.oracle_maintained, 'N') = 'N'
                  AND u.account_status = 'OPEN'
            """) or {}
            # Deynao "Pouvoir élevé": PUBLIC dangerous grants = small curated set, not all SYS grants.
            public_grants = fetch_one(conn, """
                SELECT COUNT(*) AS n FROM dba_tab_privs
                WHERE grantee = 'PUBLIC'
                  AND privilege IN ('EXECUTE','ALL')
                  AND (
                    (owner='SYS' AND table_name IN (
                      'UTL_FILE','UTL_HTTP','UTL_TCP','UTL_SMTP','UTL_INADDR','UTL_MAIL',
                      'DBMS_LOB','DBMS_SQL','DBMS_SYS_SQL','DBMS_RANDOM','DBMS_BACKUP_RESTORE',
                      'DBMS_ADVISOR','DBMS_SCHEDULER','DBMS_JOB','DBMS_CREDENTIAL','DBMS_CRYPTO',
                      'DBMS_DATAPUMP','DBMS_JAVA','DBMS_JAVA_TEST','HTTPURITYPE','DBMS_NETWORK_ACL_ADMIN'
                    ))
                    OR (owner='PUBLIC' AND table_name IN ('DBMS_SYS_SQL'))
                  )
            """) or {}
            sec_summary = {k: int(v) if isinstance(v, (int, float)) else v
                           for k, v in syspriv_summary.items()}
            sec_summary.update({
                "defpwd_count": int(defpwd.get("n") or 0),
                "inactive_open_count": int(inactive.get("n") or 0),
                "open_count": int(open_count_row.get("n") or 0),
                "audit_trail": audit.get("audit_trail"),
                "audit_sysops": audit.get("audit_sysops"),
                "verify_function": profile.get("verify_function"),
                "password_life_time": profile.get("password_life_time"),
                "failed_login_attempts": profile.get("failed_login_attempts"),
                "elevated_count": int(elevated.get("n") or 0),
                "public_dangerous_grants": int(public_grants.get("n") or 0),
                "unified_policy_count": int(unified_any.get("n") or unified.get("n") or 0),
                "unified_policies_enabled": int(unified_any.get("n") or unified.get("n") or 0) > 0,
                "session_audit_configured": int(unified_any.get("n") or unified.get("n") or 0) > 0,
            })
            return CollectorResult(domain="security", status="success", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Sécurité collectée.",
                                   payload={"users": users, "roles": roles, "summary": sec_summary})
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(domain="security", status="failed", collected_at=collected_at,
                                   duration_ms=int((time.perf_counter()-started)*1000),
                                   summary="Échec collecte sécurité.", payload={}, error_code=code, error_message=msg)
        finally:
            try: conn and conn.close()
            except Exception: pass
