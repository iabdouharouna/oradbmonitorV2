"""Pytest fixtures for oradbmon backend tests.

Provides isolated settings/temp DuckDB per test, app/TestClient wiring with
lifespan, and helpers for auth/bootstrap. Secrets/credentials are test-only and
must never be logged.
"""

from __future__ import annotations

import importlib
import os
from collections.abc import Iterator
from pathlib import Path
from typing import Callable

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

# Ensure backend package is importable when running from repo root in some envs.
# (PYTHONPATH=backend is still the recommended invocation.)
ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = ROOT / "backend"
if str(BACKEND_ROOT) not in os.sys.path:
    os.sys.path.insert(0, str(BACKEND_ROOT))


def _patch_get_settings(settings_obj) -> Callable[[], object]:
    """Patch get_settings references across modules that cache/import it."""

    def _get():
        return settings_obj

    # Core config cache
    import app.core.config as cfg

    try:
        cfg.get_settings.cache_clear()
    except Exception:
        pass
    cfg.get_settings = _get  # type: ignore[assignment]

    # Modules that import get_settings into their namespace
    module_names = [
        "app.core.security",
        "app.services.security.key_management",
        "app.api.deps",
        "app.db.duckdb",
        "app.services.auth.service",
    ]
    for name in module_names:
        try:
            mod = importlib.import_module(name)
            if hasattr(mod, "get_settings"):
                setattr(mod, "get_settings", _get)
        except Exception:
            # Best-effort; tests should still control settings via app/dependency overrides.
            pass
    return _get


@pytest.fixture()
def test_settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Create isolated Settings instance backed by temp DuckDB and test secrets."""
    db_path = tmp_path / "test.duckdb"
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("APP_DEBUG", "false")
    monkeypatch.setenv("APP_NAME", "oradbmon-test")
    monkeypatch.setenv("DATABASE_PATH", str(db_path))
    monkeypatch.setenv("JWT_SECRET_KEY", "test-jwt-secret-key-0123456789-abcdef")
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "60")
    monkeypatch.setenv("FERNET_KEY", Fernet.generate_key().decode())
    monkeypatch.setenv("INITIAL_ADMIN_USERNAME", "admin")
    monkeypatch.setenv("INITIAL_ADMIN_PASSWORD", "AdminPass123!")
    monkeypatch.setenv("SCHEDULER_ENABLED", "false")
    monkeypatch.setenv("MONITORING_JOB_ENABLED", "false")
    monkeypatch.setenv("RETENTION_JOB_ENABLED", "false")
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173")
    monkeypatch.setenv("API_BASE_PATH", "/api")

    from app.core.config import Settings, get_settings

    try:
        get_settings.cache_clear()
    except Exception:
        pass

    settings = Settings()
    _patch_get_settings(settings)
    try:
        yield settings
    finally:
        try:
            get_settings.cache_clear()
        except Exception:
            pass
        try:
            from app.db.duckdb import db_manager

            db_manager.shutdown()
        except Exception:
            pass


@pytest.fixture()
def db_manager(test_settings):
    """Initialized DatabaseManager bound to isolated test settings."""
    from app.db.duckdb import DatabaseManager

    manager = DatabaseManager()
    manager.startup(test_settings)
    try:
        yield manager
    finally:
        manager.shutdown()


@pytest.fixture()
def app(test_settings):
    """FastAPI app with lifespan/TestClient-compatible wiring and patched settings."""
    from app.core.config import get_settings as dep_get_settings
    from app.db.duckdb import db_manager as module_db_manager
    from app.main import create_app

    # Ensure clean global manager state before/after app lifecycle.
    try:
        module_db_manager.shutdown()
    except Exception:
        pass

    getter = _patch_get_settings(test_settings)
    application = create_app(test_settings)
    application.dependency_overrides[dep_get_settings] = getter
    try:
        yield application
    finally:
        application.dependency_overrides.clear()
        try:
            module_db_manager.shutdown()
        except Exception:
            pass


@pytest.fixture()
def client(app) -> Iterator[TestClient]:
    """Synchronous TestClient running app lifespan."""
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def bootstrap_admin(app):
    """Ensure initial admin user exists and return created record (or existing info)."""
    from app.services.auth.service import AuthService

    dbm = app.state.db_manager
    settings = getattr(app.state, "settings", None)
    svc = AuthService(dbm, settings=settings)
    return svc.ensure_bootstrap_admin()


@pytest.fixture()
def admin_auth_headers(client, bootstrap_admin, test_settings) -> dict[str, str]:
    """Return Authorization headers for bootstrapped admin user."""
    username = test_settings.initial_admin_username
    password = (
        test_settings.initial_admin_password.get_secret_value()
        if hasattr(test_settings.initial_admin_password, "get_secret_value")
        else str(test_settings.initial_admin_password)
    )
    resp = client.post("/api/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


SENSITIVE_KEY_MARKERS = ("password", "secret", "token", "fernet", "ciphertext", "jwt")


def assert_no_sensitive_values_in_payload(payload, forbidden_values: list[str] | None = None) -> None:
    """Recursively assert known sensitive raw values do not appear in API payloads."""
    forbidden = [v for v in (forbidden_values or []) if v]
    if not forbidden:
        return

    def _walk(value):
        if isinstance(value, dict):
            for v in value.values():
                _walk(v)
        elif isinstance(value, list):
            for v in value:
                _walk(v)
        elif isinstance(value, str):
            for secret in forbidden:
                assert secret not in value, "Sensitive value leaked in payload"

    _walk(payload)
