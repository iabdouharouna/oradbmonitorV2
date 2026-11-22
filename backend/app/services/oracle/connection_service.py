"""Oracle connectivity service (python-oracledb thin mode).

Provides low-level connection/test primitives for registered or transient Oracle
targets. This module must never log secrets (passwords, tokens, secret-bearing
DSNs/connection strings) and must return sanitized, user-safe error messages.

External guidance consulted: python-oracledb official connection/troubleshooting
docs (thin mode, host/port/service_name, tcp_connect_timeout/retry_count, SELECT 1 FROM dual).
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from typing import Any, Callable

import oracledb

logger = logging.getLogger(__name__)


class OracleConnectionError(Exception):
    """Sanitized Oracle connectivity/service error."""

    def __init__(self, message: str, *, code: str = "oracle_connection_error") -> None:
        super().__init__(message)
        self.message = message
        self.code = code


@dataclass(frozen=True)
class OracleTestResult:
    """Result of an Oracle connectivity test."""

    success: bool
    status: str  # success | failed
    message: str | None
    details_code: str | None
    latency_ms: int | None = None


def _sanitize_error(exc: Exception) -> tuple[str, str]:
    """Map driver/connection exceptions to safe client-facing messages/codes.

    Raw exception details may contain sensitive or environment-specific data and
    must not be returned to API clients. A sanitized code can be logged.
    """
    raw = str(exc)
    upper = raw.upper()

    # Common Oracle/network error patterns (best-effort mapping).
    if "ORA-01017" in upper:
        return "Identifiants Oracle invalides (utilisateur/mot de passe).", "invalid_credentials"
    if "DPY-6005" in upper or "DPY-6001" in upper or "ORA-12514" in upper or "ORA-12504" in upper:
        return "Service Oracle introuvable ou non enregistré sur le listener.", "service_unreachable"
    if "ORA-12541" in upper or "ORA-12543" in upper or "DPY-4001" in upper or "CONNECTION REFUSED" in upper:
        return "Connexion refusée par le serveur/listener Oracle.", "connection_refused"
    if "TIMEOUT" in upper or "DPY-4027" in upper or "ORA-12170" in upper:
        return "Délai de connexion dépassé vers la cible Oracle.", "timeout"
    if "ORA-28000" in upper:
        return "Compte Oracle verrouillé.", "account_locked"
    if "ORA-12545" in upper or "DPY-4005" in upper or "NAME OR SERVICE NOT KNOWN" in upper:
        return "Hôte Oracle introuvable ou résolution réseau impossible.", "host_unreachable"
    return "Échec de la connexion Oracle. Vérifiez les paramètres réseau/service.", "connect_failed"


class OracleConnectionService:
    """Thin-mode Oracle connection/test service.

    Extension points for future work:
    - Pooling: introduce pool factory/acquire/release methods (single-target or multi-target).
    - Query execution: add safe query/collector execution helpers with timeouts and row limits.
    - TLS/wallet/auth modes: extend connect parameter building as needed.
    """

    def __init__(
        self,
        *,
        connect_timeout_seconds: int = 5,
        retry_count: int = 0,
        connect_func: Callable[..., Any] | None = None,
    ) -> None:
        self.connect_timeout_seconds = max(1, int(connect_timeout_seconds))
        self.retry_count = max(0, int(retry_count))
        self._connect_func = connect_func or oracledb.connect

    @staticmethod
    def validate_connection_params(*, host: str, port: int, service_name: str, username: str, password: str) -> None:
        if not str(host or "").strip():
            raise OracleConnectionError("L'hôte Oracle est requis.", code="invalid_params")
        if not (1 <= int(port) <= 65535):
            raise OracleConnectionError("Le port Oracle doit être compris entre 1 et 65535.", code="invalid_params")
        if not str(service_name or "").strip():
            raise OracleConnectionError("Le service Oracle est requis.", code="invalid_params")
        if not str(username or "").strip():
            raise OracleConnectionError("Le nom d'utilisateur Oracle est requis.", code="invalid_params")
        if password is None or str(password) == "":
            raise OracleConnectionError("Le mot de passe Oracle est requis.", code="invalid_params")

    def build_connect_kwargs(
        self,
        *,
        host: str,
        port: int,
        service_name: str,
        username: str,
        password: str,
        as_sysdba: bool = False,
    ) -> dict[str, Any]:
        """Build python-oracledb thin-mode connection kwargs.

        Uses discrete parameters (host/port/service_name) to avoid embedding
        secrets in a DSN string.
        """
        kwargs: dict[str, Any] = {
            "user": username,
            "password": password,
            "host": host,
            "port": int(port),
            "service_name": service_name,
            "tcp_connect_timeout": self.connect_timeout_seconds,
            "retry_count": self.retry_count,
        }
        # SYSDBA/privilege modes may be added by future flows if required; keep
        # parameter available in contracts but only pass supported values safely.
        if as_sysdba:
            # python-oracledb supports mode constants for privileged sessions when
            # appropriate; do not enable implicitly. Environment/account dependent.
            try:
                kwargs["mode"] = oracledb.AUTH_MODE_SYSDBA  # type: ignore[attr-defined]
            except Exception:
                # Fall back without mode if driver constant unavailable; connection may fail
                # with a sanitized error mapped above/by caller context.
                pass
        return kwargs

    def connect(
        self,
        *,
        host: str,
        port: int,
        service_name: str,
        username: str,
        password: str,
        as_sysdba: bool = False,
    ):
        """Create a standalone thin-mode connection (caller must close)."""
        self.validate_connection_params(
            host=host, port=port, service_name=service_name, username=username, password=password
        )
        kwargs = self.build_connect_kwargs(
            host=host,
            port=port,
            service_name=service_name,
            username=username,
            password=password,
            as_sysdba=as_sysdba,
        )
        return self._connect_func(**kwargs)

    def test_connection(
        self,
        *,
        host: str,
        port: int,
        service_name: str,
        username: str,
        password: str,
        as_sysdba: bool = False,
    ) -> OracleTestResult:
        """Perform a lightweight Oracle connectivity test (`SELECT 1 FROM dual`)."""
        start = time.perf_counter()
        conn = None
        try:
            conn = self.connect(
                host=host,
                port=port,
                service_name=service_name,
                username=username,
                password=password,
                as_sysdba=as_sysdba,
            )
            with conn.cursor() as cur:
                cur.execute("SELECT 1 FROM dual")
                cur.fetchone()
            latency_ms = int((time.perf_counter() - start) * 1000)
            return OracleTestResult(
                success=True,
                status="success",
                message="Connexion Oracle réussie.",
                details_code=None,
                latency_ms=latency_ms,
            )
        except OracleConnectionError as exc:
            latency_ms = int((time.perf_counter() - start) * 1000)
            return OracleTestResult(
                success=False,
                status="failed",
                message=exc.message,
                details_code=exc.code,
                latency_ms=latency_ms,
            )
        except oracledb.Error as exc:
            # Log sanitized code only; never include credentials/secret-bearing DSN.
            safe_message, code = _sanitize_error(exc)
            logger.warning("Oracle connection test failed (code=%s)", code)
            latency_ms = int((time.perf_counter() - start) * 1000)
            return OracleTestResult(
                success=False,
                status="failed",
                message=safe_message,
                details_code=code,
                latency_ms=latency_ms,
            )
        except Exception:
            logger.exception("Unexpected error during Oracle connection test")
            latency_ms = int((time.perf_counter() - start) * 1000)
            return OracleTestResult(
                success=False,
                status="failed",
                message="Erreur inattendue lors du test de connexion Oracle.",
                details_code="unexpected_error",
                latency_ms=latency_ms,
            )
        finally:
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    logger.warning("Failed to close Oracle test connection cleanly")
