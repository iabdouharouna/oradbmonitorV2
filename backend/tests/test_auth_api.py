from __future__ import annotations


def _admin_creds(test_settings):
    username = test_settings.initial_admin_username
    password = (
        test_settings.initial_admin_password.get_secret_value()
        if hasattr(test_settings.initial_admin_password, "get_secret_value")
        else str(test_settings.initial_admin_password)
    )
    return username, password


def test_login_success_and_me_and_logout(client, bootstrap_admin, test_settings):
    username, password = _admin_creds(test_settings)
    resp = client.post("/api/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body.get("token_type") == "bearer"
    assert isinstance(body.get("access_token"), str) and body["access_token"]
    assert body.get("user", {}).get("username") == username
    # Ensure sensitive secrets are not exposed in login payload
    payload_str = str(body).lower()
    assert "password_hash" not in payload_str
    assert password.lower() not in payload_str

    headers = {"Authorization": f"Bearer {body['access_token']}"}
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200, me.text
    me_body = me.json()
    assert me_body.get("username") == username
    assert me_body.get("role") == "admin"
    assert "password_hash" not in str(me_body).lower()

    protected = client.get("/api/auth/protected/ping", headers=headers)
    assert protected.status_code == 200

    logout = client.post("/api/auth/logout", headers=headers)
    assert logout.status_code == 200


def test_login_invalid_credentials_rejected(client, bootstrap_admin, test_settings):
    username, _ = _admin_creds(test_settings)
    resp = client.post("/api/auth/login", json={"username": username, "password": "wrong-password"})
    assert resp.status_code == 401


def test_protected_endpoints_require_valid_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.token.value"}).status_code == 401
    assert client.post("/api/auth/logout", headers={"Authorization": "Bearer invalid.token.value"}).status_code == 401
