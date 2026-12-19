import pytest
from fastapi.testclient import TestClient

from app.main import app

GOOD = {"username": "user", "password": "password"}


@pytest.fixture
def client():
    return TestClient(app)


def test_login_starts_a_session(client):
    response = client.post("/api/login", json=GOOD)
    assert response.status_code == 200
    assert response.json() == {"username": "user"}
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=strict" in cookie

    me = client.get("/api/me")
    assert me.status_code == 200
    assert me.json() == {"username": "user"}


@pytest.mark.parametrize(
    "credentials",
    [
        {"username": "user", "password": "wrong"},
        {"username": "other", "password": "password"},
        {"username": "", "password": ""},
    ],
)
def test_bad_login_is_rejected(client, credentials):
    response = client.post("/api/login", json=credentials)
    assert response.status_code == 401
    assert "set-cookie" not in response.headers
    assert client.get("/api/me").status_code == 401


def test_me_requires_a_session(client):
    assert client.get("/api/me").status_code == 401


def test_logout_ends_the_session(client):
    client.post("/api/login", json=GOOD)
    assert client.post("/api/logout").status_code == 204
    assert client.get("/api/me").status_code == 401


def test_tampered_cookie_is_rejected(client):
    client.post("/api/login", json=GOOD)
    payload, signature = client.cookies["session"].split(".", 1)
    client.cookies.clear()
    tampered = ("A" if payload[0] != "A" else "B") + payload[1:]
    client.cookies.set("session", f"{tampered}.{signature}")
    assert client.get("/api/me").status_code == 401
