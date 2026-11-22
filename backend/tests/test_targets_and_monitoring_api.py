from __future__ import annotations

from types import SimpleNamespace

from app.services.oracle import OracleTargetService
from app.services.oracle.collectors.base import CollectorResult
from app.services.oracle.collectors.connectivity import ConnectivityCollector


def _create_target_payload():
    return {
        "name": "DB_TEST_1",
        "host": "10.0.0.1",
        "port": 1521,
        "service_name": "ORCLPDB1",
        "username": "monitor",
        "password": "Secret123!",
        "environment": "test",
        "as_sysdba": False,
        "description": "test target",
    }


def test_target_create_list_and_response_sanitization(client, app, monkeypatch):
    # Avoid real network calls for transient connection tests if invoked by implementation paths.
    monkeypatch.setattr(
        OracleTargetService,
        "test_transient_connection",
        lambda self, payload: SimpleNamespace(
            success=True, status="success", message="Connexion OK (mock)", details_code=None, latency_ms=12
        ),
    )

    payload = _create_target_payload()
    resp = client.post("/api/targets", json=payload)
    assert resp.status_code == 201, resp.text
    body = resp.json()
    target_id = body["id"]

    # Response must not expose secrets or ciphertext/internal persistence fields
    body_str = str(body)
    assert payload["password"] not in body_str
    assert "oracle_password_ciphertext" not in body_str
    assert "oracle_password_key_id" not in body_str
    assert "oracle_username" not in body_str
    assert "host_ip" not in body_str
    assert body.get("host") == "10.0.0.1"
    assert body.get("username") == "monitor"

    listed = client.get("/api/targets")
    assert listed.status_code == 200
    data = listed.json().get("data", [])
    assert any(t.get("id") == target_id for t in data)
    for item in data:
        s = str(item)
        assert "Secret123!" not in s
        assert "oracle_password_ciphertext" not in s

    # Verify encrypted password stored in DB (ciphertext blob, not plaintext)
    from app.repositories.targets_repository import TargetsRepository

    with app.state.db_manager.cursor() as cursor:
        repo = TargetsRepository(cursor)
        record = repo.get_by_id(target_id)
        assert record is not None
        ciphertext = record.get("oracle_password_ciphertext")
        assert ciphertext is not None
        raw = bytes(ciphertext) if isinstance(ciphertext, memoryview) else ciphertext
        assert isinstance(raw, (bytes, bytearray)) and len(raw) > 0
        assert b"Secret123!" not in bytes(raw)


def test_target_saved_test_and_monitoring_collect_contract(client, app, monkeypatch):
    # Create target
    monkeypatch.setattr(
        OracleTargetService,
        "test_transient_connection",
        lambda self, payload: SimpleNamespace(
            success=True, status="success", message="Connexion OK (mock)", details_code=None, latency_ms=12
        ),
    )
    create = client.post("/api/targets", json=_create_target_payload())
    assert create.status_code == 201, create.text
    target_id = create.json()["id"]

    # Mock saved-target test to avoid real Oracle
    def fake_saved(self, tid):
        target = self.get_target(tid)
        if not target:
            return None, None
        return (
            SimpleNamespace(success=True, status="success", message="Connexion OK (mock)", details_code=None, latency_ms=10),
            {**target, "supervision_status": "ok", "status": "ok", "last_test_status": "success"},
        )

    monkeypatch.setattr(OracleTargetService, "test_saved_target", fake_saved)

    saved_test = client.post(f"/api/targets/{target_id}/test-connection")
    assert saved_test.status_code == 200, saved_test.text
    st_body = saved_test.json()
    assert st_body.get("success") is True
    assert st_body.get("target", {}).get("id") == target_id

    # Mock collector for deterministic on-demand collection (no network)
    from datetime import datetime, timezone

    def fake_collect(self, context):
        return CollectorResult(
            domain=self.domain,
            status="success",
            collected_at=datetime.now(timezone.utc),
            duration_ms=5,
            summary="Collecte connectivité simulée",
            payload={"reachable": True, "mock": True},
        )

    monkeypatch.setattr(ConnectivityCollector, "collect", fake_collect)

    collect = client.post(f"/api/monitoring/targets/{target_id}/collect", json={"domains": ["connectivity"]})
    assert collect.status_code == 200, collect.text
    c_body = collect.json()
    assert c_body.get("target_id") == target_id
    assert c_body.get("status") in ("success", "partial")

    latest = client.get(f"/api/monitoring/targets/{target_id}/latest")
    assert latest.status_code == 200, latest.text
    l_body = latest.json()
    assert l_body.get("target_id") == target_id
    assert l_body.get("collecte_status") in ("manual_only", "not_configured", "unknown")

    latest_all = client.get("/api/monitoring/latest")
    assert latest_all.status_code == 200
    assert any(x.get("target_id") == target_id for x in latest_all.json().get("data", []))
