"""Targets repository adapter integrating persistence and credential encryption.

This module satisfies subtask 08 deliverables while building on the existing
`OracleTargetsRepository` persistence implementation. It provides encryption-aware
helpers so plaintext Oracle credentials are encrypted before storage and only
decrypted explicitly when needed for point-of-use operations (e.g. connection
tests). Decrypted secrets must never be logged or returned by API layers.
"""

from __future__ import annotations

from typing import Any

from app.repositories.oracle_targets import OracleTargetsRepository
from app.services.security.fernet_crypto import CredentialEncryptionError, FernetCryptoService


class TargetsRepository(OracleTargetsRepository):
    """Oracle targets repository with encryption-aware convenience methods."""

    def __init__(self, db, crypto_service: FernetCryptoService | None = None) -> None:  # type: ignore[override]
        super().__init__(db)
        self._crypto = crypto_service or FernetCryptoService()

    @property
    def crypto(self) -> FernetCryptoService:
        return self._crypto

    def create_with_secret(self, target: dict[str, Any], *, plaintext_password: str | None = None) -> dict[str, Any] | None:
        payload = dict(target)
        if plaintext_password is not None:
            payload["oracle_password_ciphertext"] = self._crypto.encrypt_optional_text(plaintext_password)
        elif "oracle_password" in payload:
            # Defensive: never persist plaintext field if accidentally provided.
            payload["oracle_password_ciphertext"] = self._crypto.encrypt_optional_text(
                payload.pop("oracle_password", None)
            )
        return self.create(payload)

    def update_with_secret(
        self,
        target_id: str,
        updates: dict[str, Any],
        *,
        plaintext_password: str | None = None,
    ) -> dict[str, Any] | None:
        payload = dict(updates)
        if plaintext_password is not None:
            payload["oracle_password_ciphertext"] = self._crypto.encrypt_optional_text(plaintext_password)
        elif "oracle_password" in payload:
            payload["oracle_password_ciphertext"] = self._crypto.encrypt_optional_text(
                payload.pop("oracle_password", None)
            )
        return self.update(target_id, payload)

    def get_decrypted_password(self, target_id: str) -> str | None:
        record = self.get_by_id(target_id)
        if not record:
            return None
        ciphertext = record.get("oracle_password_ciphertext")
        return self._crypto.decrypt_optional_to_text(ciphertext)

    def has_stored_password(self, target_id: str) -> bool:
        record = self.get_by_id(target_id)
        if not record:
            return False
        return self._crypto.is_ciphertext_present(record.get("oracle_password_ciphertext"))

    @staticmethod
    def sanitize_for_response(record: dict[str, Any] | None) -> dict[str, Any] | None:
        """Return a copy without encrypted/secret internal fields."""
        if record is None:
            return None
        safe = dict(record)
        safe.pop("oracle_password_ciphertext", None)
        safe.pop("oracle_password_key_id", None)
        return safe

    @staticmethod
    def sanitize_many_for_response(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return [TargetsRepository.sanitize_for_response(r) or {} for r in records]


__all__ = ["TargetsRepository", "CredentialEncryptionError", "OracleTargetsRepository"]
