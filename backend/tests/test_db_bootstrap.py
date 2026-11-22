from __future__ import annotations

from app.db.duckdb import DatabaseManager, get_schema_version, ping


def test_database_bootstrap_and_ping(test_settings):
    manager = DatabaseManager()
    manager.startup(test_settings)
    try:
        with manager.cursor() as cursor:
            assert ping(cursor) is True
            assert get_schema_version(cursor) == "1"
            row = cursor.execute(
                "SELECT value, updated_at FROM app_meta WHERE key = 'schema_version'"
            ).fetchone()
            assert row is not None
            assert str(row[0]) == "1"
    finally:
        manager.shutdown()
    assert manager.is_initialized is False


def test_app_lifespan_health_endpoints(client):
    r = client.get("/api/health/live")
    assert r.status_code == 200
    assert r.json().get("status") == "ok"

    r = client.get("/api/health/ready")
    assert r.status_code == 200
    body = r.json()
    assert body.get("checks", {}).get("database") == "ok"

    r = client.get("/api/version")
    assert r.status_code == 200
    assert "name" in r.json() and "version" in r.json()
