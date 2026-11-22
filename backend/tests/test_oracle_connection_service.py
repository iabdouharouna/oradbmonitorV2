from __future__ import annotations

import oracledb

from app.services.oracle.connection_service import OracleConnectionService


class FakeCursor:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False

    def execute(self, _sql):
        return None

    def fetchone(self):
        return (1,)


class FakeConnection:
    def cursor(self):
        return FakeCursor()

    def close(self):
        return None


class FakeOracleError(oracledb.Error):
    """Driver-like error carrying Oracle error text for sanitization mapping tests."""



def test_test_connection_success_sanitized_result():
    svc = OracleConnectionService(connect_func=lambda **_: FakeConnection())
    result = svc.test_connection(
        host="localhost",
        port=1521,
        service_name="FREEPDB1",
        username="dbsnmp",
        password="secret",
    )
    assert result.success is True
    assert result.status == "success"
    assert result.details_code is None
    assert "secret" not in (result.message or "").lower()


def test_test_connection_maps_invalid_credentials_without_leaking_secret():
    secret = "TopSecretPwd!"

    def _raise(**kwargs):
        assert kwargs.get("password") == secret
        raise FakeOracleError("ORA-01017: invalid username/password; logon denied")

    svc = OracleConnectionService(connect_func=_raise)
    result = svc.test_connection(
        host="localhost",
        port=1521,
        service_name="FREEPDB1",
        username="dbsnmp",
        password=secret,
    )
    assert result.success is False
    assert result.status == "failed"
    assert result.details_code == "invalid_credentials"
    assert secret not in (result.message or "")


def test_test_connection_validates_required_params():
    svc = OracleConnectionService(connect_func=lambda **_: FakeConnection())
    result = svc.test_connection(host="", port=1521, service_name="FREEPDB1", username="u", password="p")
    assert result.success is False
    assert result.details_code == "invalid_params"
