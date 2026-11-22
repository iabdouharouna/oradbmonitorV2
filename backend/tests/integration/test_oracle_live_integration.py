"""Env-gated live Oracle integration tests.

Targets provided local DB by default (user request):
  host=localhost, port=1521, service_name=FREEPDB1, username=dbsnmp

Credentials must be supplied via environment variables only (never hardcoded).

Enable with:
  RUN_ORACLE_INTEGRATION_TESTS=1 (or true/yes/on)
  ORADBMON_TEST_ORACLE_PASSWORD=<secret>  (or ORADBMON_TEST_ORA_PASSWORD)

Optional overrides:
  ORADBMON_TEST_ORACLE_HOST (default: localhost)
  ORADBMON_TEST_ORACLE_PORT (default: 1521)
  ORADBMON_TEST_ORACLE_SERVICE (default: FREEPDB1)
  ORADBMON_TEST_ORACLE_USER (default: dbsnmp)
"""

from __future__ import annotations

import importlib
import os
from pathlib import Path

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient


def _env_truthy(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes", "on"}


RUN_LIVE = _env_truthy("RUN_ORACLE_INTEGRATION_TESTS")
ORA_PASSWORD = os.getenv("ORADBMON_TEST_ORACLE_PASSWORD") or os.getenv("ORADBMON_TEST_ORA_PASSWORD") or ""

ORA_HOST = os.getenv("ORADBMON_TEST_ORACLE_HOST", "localhost")
ORA_PORT = int(os.getenv("ORADBMON_TEST_ORACLE_PORT", "1521"))
ORA_SERVICE = os.getenv("ORADBMON_TEST_ORACLE_SERVICE", "FREEPDB1")
ORA_USER = os.getenv("ORADBMON_TEST_ORACLE_USER", "dbsnmp")

pytestmark = pytest.mark.skipif(
    not (RUN_LIVE and ORA_PASSWORD),
    reason=(
        "Live Oracle integration tests are env-gated. "
        "Defaults target localhost:1521/FREEPDB1 (user dbsnmp). "
        "Set RUN_ORACLE_INTEGRATION_TESTS=1 and ORADBMON_TEST_ORACLE_PASSWORD to run."
    ),
)


def _make_settings(tmp_path: Path):
    from app.core.config import Settings

    return Settings(
        app_env="test",
        app_debug=False,
        app_name="oradbmon-test",
        database_path=str(tmp_path / "oracle-live.duckdb"),
        jwt_secret_key="test-jwt-secret-key-0123456789-abcdef",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=60,
        fernet_key=Fernet.generate_key().decode(),
        scheduler_enabled=False,
        monitoring_job_enabled=False,
        retention_job_enabled=False,
        api_base_path="/api",
    )


def _patch_get_settings(settings_obj):
    import app.core.config as cfg

    def _get():
        return settings_obj

    try:
        cfg.get_settings.cache_clear()
    except Exception:
        pass
    cfg.get_settings = _get  # type: ignore[assignment]
    for name in ["app.core.security", "app.services.security.key_management", "app.api.deps"]:
        try:
            mod = importlib.import_module(name)
            if hasattr(mod, "get_settings"):
                setattr(mod, "get_settings", _get)
        except Exception:
            pass
    return _get


@pytest.fixture()
def live_client(tmp_path):
    from app.core.config import get_settings as dep_get_settings
    from app.db.duckdb import db_manager as module_db_manager
    from app.main import create_app

    settings = _make_settings(tmp_path)
    getter = _patch_get_settings(settings)
    try:
        module_db_manager.shutdown()
    except Exception:
        pass
    app = create_app(settings)
    app.dependency_overrides[dep_get_settings] = getter
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.clear()
        try:
            module_db_manager.shutdown()
        except Exception:
            pass


def test_live_oracle_transient_test_saved_target_and_collect(live_client):
    # 1) Transient connection test (real Oracle, provided local DB by default)
    r = live_client.post(
        "/api/targets/test-connection",
        json={
            "host": ORA_HOST,
            "port": ORA_PORT,
            "service_name": ORA_SERVICE,
            "username": ORA_USER,
            "password": ORA_PASSWORD,
        },
    )
    assert r.status_code == 200, r.text
    assert r.json().get("success") is True, r.text

    # 2) Create target (encrypted credential at rest)
    payload = {
        "name": "FREEPDB1_local_live_integration",
        "host": ORA_HOST,
        "port": ORA_PORT,
        "service_name": ORA_SERVICE,
        "username": ORA_USER,
        "password": ORA_PASSWORD,
        "environment": "test",
    }
    created = live_client.post("/api/targets", json=payload)
    assert created.status_code == 201, created.text
    body = created.json()
    target_id = body["id"]
    assert ORA_PASSWORD not in str(body)

    # 3) Saved target test (decrypt-at-point-of-use)
    saved = live_client.post(f"/api/targets/{target_id}/test-connection")
    assert saved.status_code == 200, saved.text
    assert saved.json().get("success") is True, saved.text

    # 4) On-demand connectivity collection
    collected = live_client.post(
        f"/api/monitoring/targets/{target_id}/collect",
        json={"domains": ["connectivity"], "timeout_seconds": 5},
    )
    assert collected.status_code == 200, collected.text
    c_body = collected.json()
    assert c_body.get("status") in ("success", "partial"), c_body

    # 5) Latest target state
    latest = live_client.get(f"/api/monitoring/targets/{target_id}/latest")
    assert latest.status_code == 200, latest.text
    l_body = latest.json()
    assert l_body.get("target_id") == target_id
    assert l_body.get("supervision_status") in ("ok", "warning", "unknown", "error")
    assert ORA_PASSWORD not in str(l_body)
