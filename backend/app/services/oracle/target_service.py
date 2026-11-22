"""Oracle target registration/test service foundation.

Coordinates DuckDB persistence, encrypted credential handling, and on-demand
Oracle connectivity tests. Plaintext credentials are used only at point-of-use
and must never be logged or returned in API responses.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any

import duckdb

from app.db.duckdb import DatabaseManager, transaction
from app.repositories.targets_repository import TargetsRepository
from app.services.oracle.connection_service import OracleConnectionService, OracleTestResult
from app.services.security.fernet_crypto import CredentialEncryptionError, FernetCryptoService

logger = logging.getLogger(__name__)


class OracleTargetService:
    """Service layer for Oracle target CRUD/list/test foundations."""

    def __init__(
        self,
        db_manager: DatabaseManager,
        *,
        crypto_service: FernetCryptoService | None = None,
        connection_service: OracleConnectionService | None = None,
    ) -> None:
        self._db_manager = db_manager
        self._crypto = crypto_service or FernetCryptoService()
        self._connection_service = connection_service or OracleConnectionService()

    @property
    def connection_service(self) -> OracleConnectionService:
        return self._connection_service

    @staticmethod
    def _now_iso() -> str:
        return datetime.now(timezone.utc).isoformat()

    @staticmethod
    def _normalize_target_input(data: dict[str, Any]) -> dict[str, Any]:
        # Accept API field names and map to persistence schema.
        mapped = dict(data)
        if "host" in mapped and "host_ip" not in mapped:
            mapped["host_ip"] = mapped.pop("host")
        if "username" in mapped and "oracle_username" not in mapped:
            mapped["oracle_username"] = mapped.pop("username")
        return mapped

    @staticmethod
    def _to_api_target(record: dict[str, Any] | None) -> dict[str, Any] | None:
        if record is None:
            return None
        safe = TargetsRepository.sanitize_for_response(record) or {}
        # API-facing aliases
        if "host_ip" in safe and "host" not in safe:
            safe["host"] = safe.get("host_ip")
        if "oracle_username" in safe and "username" not in safe:
            safe["username"] = safe.get("oracle_username")
        # Remove persistence-only/internal fields not present in API schemas.
        safe.pop("host_ip", None)
        safe.pop("oracle_username", None)
        # Ensure non-secret UI fields exist
        safe.setdefault("last_checked_at", safe.get("last_tested_at"))
        safe.setdefault("supervision_status", safe.get("status") or "unknown")
        safe.setdefault("as_sysdba", False)
        return safe

    def list_targets(self) -> list[dict[str, Any]]:
        with self._db_manager.cursor() as cursor:
            repo = TargetsRepository(cursor, crypto_service=self._crypto)
            rows = repo.list_all()
        return [self._to_api_target(r) for r in rows if r is not None]  # type: ignore[misc]

    def get_target(self, target_id: str) -> dict[str, Any] | None:
        with self._db_manager.cursor() as cursor:
            repo = TargetsRepository(cursor, crypto_service=self._crypto)
            record = repo.get_by_id(target_id)
        return self._to_api_target(record)

    def create_target(self, payload: dict[str, Any]) -> dict[str, Any]:
        target_id = str(payload.get("id") or uuid.uuid4())
        data = self._normalize_target_input(payload)
        data["id"] = target_id
        data.setdefault("status", "unknown")
        data.setdefault("last_test_status", "not_tested")
        plaintext_password = data.pop("password", None)

        try:
            with self._db_manager.cursor() as cursor:
                with transaction(cursor):
                    repo = TargetsRepository(cursor, crypto_service=self._crypto)
                    record = repo.create_with_secret(data, plaintext_password=plaintext_password)
        except CredentialEncryptionError as exc:
            raise ValueError(str(exc)) from exc

        if record is None:
            raise RuntimeError("Failed to create target record")
        return self._to_api_target(record)  # type: ignore[return-value]

    def update_target(self, target_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
        data = self._normalize_target_input(payload)
        plaintext_password = data.pop("password", None)
        try:
            with self._db_manager.cursor() as cursor:
                with transaction(cursor):
                    repo = TargetsRepository(cursor, crypto_service=self._crypto)
                    existing = repo.get_by_id(target_id)
                    if not existing:
                        return None
                    record = repo.update_with_secret(target_id, data, plaintext_password=plaintext_password)
        except CredentialEncryptionError as exc:
            raise ValueError(str(exc)) from exc
        return self._to_api_target(record)

    def delete_target(self, target_id: str) -> bool:
        with self._db_manager.cursor() as cursor:
            with transaction(cursor):
                repo = TargetsRepository(cursor, crypto_service=self._crypto)
                existing = repo.get_by_id(target_id)
                if not existing:
                    return False
                repo.delete(target_id)
                return True

    def test_transient_connection(self, payload: dict[str, Any]) -> OracleTestResult:
        """Test connectivity using provided parameters without persistence."""
        host = str(payload.get("host") or payload.get("host_ip") or "").strip()
        port = int(payload.get("port") or 1521)
        service_name = str(payload.get("service_name") or "").strip()
        username = str(payload.get("username") or "").strip()
        password = payload.get("password")
        as_sysdba = bool(payload.get("as_sysdba", False))
        return self._connection_service.test_connection(
            host=host,
            port=port,
            service_name=service_name,
            username=username,
            password=str(password) if password is not None else "",
            as_sysdba=as_sysdba,
        )

    def test_saved_target(self, target_id: str) -> tuple[OracleTestResult | None, dict[str, Any] | None]:
        """Test a stored target by decrypting credentials at point-of-use.

        Returns (result, updated_target_api_record). Result is None if target missing.
        """
        with self._db_manager.cursor() as cursor:
            repo = TargetsRepository(cursor, crypto_service=self._crypto)
            record = repo.get_by_id(target_id)
            if not record:
                return None, None
            try:
                password = self._crypto.decrypt_optional_to_text(record.get("oracle_password_ciphertext"))
            except CredentialEncryptionError as exc:
                logger.warning("Stored target credential decryption failed (target_id=%s)", target_id)
                # Persist sanitized error state
                with transaction(cursor):
                    repo.update_test_result(
                        target_id,
                        status="error",
                        last_test_status="failed",
                        last_test_error="Impossible de déchiffrer les identifiants enregistrés (clé/chiffrement).",
                    )
                    updated = repo.get_by_id(target_id)
                failed = OracleTestResult(
                    success=False,
                    status="failed",
                    message="Identifiants enregistrés indisponibles (erreur de déchiffrement).",
                    details_code="credential_decrypt_failed",
                    latency_ms=None,
                )
                return failed, self._to_api_target(updated)

        if not password:
            # No stored password; cannot test
            failed = OracleTestResult(
                success=False,
                status="failed",
                message="Aucun mot de passe enregistré pour cette cible.",
                details_code="missing_password",
                latency_ms=None,
            )
            with self._db_manager.cursor() as cursor:
                with transaction(cursor):
                    repo = TargetsRepository(cursor, crypto_service=self._crypto)
                    repo.update_test_result(target_id, status="unknown", last_test_status="failed", last_test_error=failed.message)
                    updated = repo.get_by_id(target_id)
            return failed, self._to_api_target(updated)

        result = self._connection_service.test_connection(
            host=str(record.get("host_ip") or ""),
            port=int(record.get("port") or 1521),
            service_name=str(record.get("service_name") or ""),
            username=str(record.get("oracle_username") or ""),
            password=password,
            as_sysdba=False,
        )

        new_status = "ok" if result.success else "error"
        last_test_error = None if result.success else (result.message or "Échec du test de connexion.")
        with self._db_manager.cursor() as cursor:
            with transaction(cursor):
                repo = TargetsRepository(cursor, crypto_service=self._crypto)
                repo.update_test_result(
                    target_id,
                    status=new_status,
                    last_test_status=result.status,
                    last_test_error=last_test_error,
                )
                updated = repo.get_by_id(target_id)
        return result, self._to_api_target(updated)
