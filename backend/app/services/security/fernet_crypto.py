"""Fernet-based encrypt/decrypt utilities for sensitive stored values.

Used primarily for Oracle target credentials at rest in DuckDB. Plaintext secrets
must never be logged or returned in API responses; decryption should occur only
at the point of use (e.g. connection test).
"""

from __future__ import annotations

from typing import Any

from cryptography.fernet import InvalidToken

from app.services.security.key_management import KeyManagementError, KeyManager


class CredentialEncryptionError(ValueError):
    """Raised when encryption/decryption cannot be completed safely."""


class FernetCryptoService:
    """Encrypt/decrypt service backed by configured Fernet key material."""

    def __init__(self, key_manager: KeyManager | None = None) -> None:
        self._key_manager = key_manager or KeyManager()

    def encrypt_text(self, plaintext: str) -> bytes:
        """Encrypt a UTF-8 string secret into Fernet token bytes."""
        if plaintext is None:
            raise CredentialEncryptionError("Cannot encrypt empty secret value.")
        try:
            encryptor, _ = self._key_manager.get_encrypt_decrypt()
            return encryptor.encrypt(plaintext.encode("utf-8"))
        except KeyManagementError as exc:
            raise CredentialEncryptionError(str(exc)) from exc
        except Exception as exc:
            raise CredentialEncryptionError("Failed to encrypt secret value.") from exc

    def decrypt_to_text(self, ciphertext: bytes | memoryview | None) -> str:
        """Decrypt Fernet token bytes into a UTF-8 string secret."""
        if ciphertext is None:
            raise CredentialEncryptionError("Encrypted secret is missing.")
        token = bytes(ciphertext) if isinstance(ciphertext, memoryview) else ciphertext
        if not isinstance(token, (bytes, bytearray)) or not token:
            raise CredentialEncryptionError("Encrypted secret is missing.")
        try:
            _, decryptor = self._key_manager.get_encrypt_decrypt()
            plaintext = decryptor.decrypt(bytes(token))
            return plaintext.decode("utf-8")
        except KeyManagementError as exc:
            raise CredentialEncryptionError(str(exc)) from exc
        except InvalidToken as exc:
            # Do not leak token contents or key details.
            raise CredentialEncryptionError(
                "Stored credential cannot be decrypted (invalid key or corrupted ciphertext)."
            ) from exc
        except Exception as exc:
            raise CredentialEncryptionError("Failed to decrypt secret value.") from exc

    def encrypt_optional_text(self, plaintext: str | None) -> bytes | None:
        if plaintext is None or plaintext == "":
            return None
        return self.encrypt_text(plaintext)

    def decrypt_optional_to_text(self, ciphertext: Any) -> str | None:
        if ciphertext is None:
            return None
        if isinstance(ciphertext, memoryview):
            ciphertext = bytes(ciphertext)
        if isinstance(ciphertext, (bytes, bytearray)) and len(ciphertext) == 0:
            return None
        return self.decrypt_to_text(ciphertext)

    @staticmethod
    def is_ciphertext_present(value: Any) -> bool:
        if value is None:
            return False
        if isinstance(value, memoryview):
            value = bytes(value)
        if isinstance(value, (bytes, bytearray)):
            return len(value) > 0
        return False
