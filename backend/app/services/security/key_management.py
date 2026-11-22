"""Fernet key management utilities.

MVP key source: environment/runtime configuration (`Settings.fernet_key`).
Supports future rotation by allowing multiple comma-separated Fernet keys to be
configured, where the first key is treated as primary for encryption and all
keys are accepted for decryption (MultiFernet pattern).

Security notes:
- Never hardcode keys or log key material.
- Missing/invalid keys must fail safely (raise explicit errors) rather than
  silently disabling encryption for credential storage flows.
"""

from __future__ import annotations

from dataclasses import dataclass

from cryptography.fernet import Fernet, MultiFernet

from app.core.config import Settings, get_settings


class KeyManagementError(ValueError):
    """Raised when encryption key configuration is missing or invalid."""


@dataclass(frozen=True)
class KeyMaterial:
    """Resolved key material for Fernet encryption/decryption."""

    primary: Fernet
    all_keys: tuple[Fernet, ...]
    source: str = "env"
    key_count: int = 1


class KeyManager:
    """Resolve and validate Fernet keys from application settings."""

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()

    def _raw_key_value(self) -> str:
        secret = self._settings.fernet_key
        value = secret.get_secret_value() if hasattr(secret, "get_secret_value") else str(secret)
        return (value or "").strip()

    def load_keys(self) -> KeyMaterial:
        """Load and validate configured Fernet keys.

        Accepts a single key or comma-separated keys (rotation mode). The first
        key is primary and used for encryption; all keys are used for decrypt.
        """
        raw = self._raw_key_value()
        if not raw:
            raise KeyManagementError(
                "FERNET_KEY is not configured. Credential encryption requires a valid Fernet key."
            )

        parts = [part.strip() for part in raw.split(",") if part.strip()]
        if not parts:
            raise KeyManagementError("FERNET_KEY configuration is empty after parsing.")

        try:
            fernets = tuple(Fernet(part) for part in parts)
        except Exception as exc:  # cryptography raises on invalid key format
            raise KeyManagementError("Configured Fernet key material is invalid.") from exc

        return KeyMaterial(primary=fernets[0], all_keys=fernets, source="env", key_count=len(fernets))

    def get_primary_fernet(self) -> Fernet:
        return self.load_keys().primary

    def get_decrypt_fernet(self) -> Fernet | MultiFernet:
        material = self.load_keys()
        if material.key_count == 1:
            return material.primary
        # MultiFernet encrypts with first key and decrypts by trying keys in order.
        return MultiFernet(list(material.all_keys))

    def get_encrypt_decrypt(self) -> tuple[Fernet, Fernet | MultiFernet]:
        material = self.load_keys()
        decryptor: Fernet | MultiFernet = (
            material.primary if material.key_count == 1 else MultiFernet(list(material.all_keys))
        )
        return material.primary, decryptor

    def status(self) -> dict[str, str | int | bool]:
        """Return non-sensitive key status metadata for diagnostics/docs/support."""
        try:
            material = self.load_keys()
            return {
                "configured": True,
                "valid": True,
                "source": material.source,
                "key_count": material.key_count,
                "rotation_mode": material.key_count > 1,
            }
        except KeyManagementError:
            return {
                "configured": False,
                "valid": False,
                "source": "env",
                "key_count": 0,
                "rotation_mode": False,
            }
