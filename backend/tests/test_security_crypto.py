from __future__ import annotations

import pytest
from cryptography.fernet import Fernet

from app.core.config import Settings
from app.services.security.fernet_crypto import CredentialEncryptionError, FernetCryptoService
from app.services.security.key_management import KeyManager


def _settings_with_fernet(tmp_path, key: str | None = None):
    return Settings(
        database_path=str(tmp_path / "crypto.duckdb"),
        jwt_secret_key="test-jwt-secret-key-0123456789",
        fernet_key=(key if key is not None else Fernet.generate_key().decode()),
    )


def test_fernet_encrypt_decrypt_roundtrip(tmp_path):
    settings = _settings_with_fernet(tmp_path)
    crypto = FernetCryptoService(KeyManager(settings=settings))
    plaintext = "OracleSecretP@ssw0rd!"

    ciphertext = crypto.encrypt_text(plaintext)
    assert isinstance(ciphertext, (bytes, bytearray))
    assert ciphertext != plaintext.encode("utf-8")
    assert crypto.decrypt_to_text(ciphertext) == plaintext


def test_optional_encrypt_decrypt_helpers(tmp_path):
    crypto = FernetCryptoService(KeyManager(settings=_settings_with_fernet(tmp_path)))
    assert crypto.encrypt_optional_text(None) is None
    assert crypto.encrypt_optional_text("") is None
    assert crypto.decrypt_optional_to_text(None) is None
    assert crypto.decrypt_optional_to_text(b"") is None


def test_decrypt_with_wrong_key_fails_safely(tmp_path):
    key1 = Fernet.generate_key().decode()
    key2 = Fernet.generate_key().decode()
    crypto1 = FernetCryptoService(KeyManager(settings=_settings_with_fernet(tmp_path, key1)))
    crypto2 = FernetCryptoService(KeyManager(settings=_settings_with_fernet(tmp_path, key2)))
    ciphertext = crypto1.encrypt_text("secret")

    with pytest.raises(CredentialEncryptionError):
        crypto2.decrypt_to_text(ciphertext)


def test_invalid_or_missing_key_configuration_fails_safely(tmp_path):
    with pytest.raises(CredentialEncryptionError):
        FernetCryptoService(KeyManager(settings=_settings_with_fernet(tmp_path, key=""))).encrypt_text("x")

    with pytest.raises(CredentialEncryptionError):
        FernetCryptoService(KeyManager(settings=_settings_with_fernet(tmp_path, key="not-a-fernet-key"))).encrypt_text("x")


def test_multi_key_rotation_decrypts_old_ciphertext(tmp_path):
    old_key = Fernet.generate_key().decode()
    new_key = Fernet.generate_key().decode()
    old_crypto = FernetCryptoService(KeyManager(settings=_settings_with_fernet(tmp_path, old_key)))
    ciphertext = old_crypto.encrypt_text("rotated-secret")

    # Rotation mode: first key is primary for encryption, all keys accepted for decrypt
    rotating_crypto = FernetCryptoService(KeyManager(settings=_settings_with_fernet(tmp_path, f"{new_key},{old_key}")))
    assert rotating_crypto.decrypt_to_text(ciphertext) == "rotated-secret"
