import re

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_root_serves_html():
    response = client.get("/")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert "Kanban Studio" in response.text


def test_static_assets_are_served():
    assets = re.findall(r'(?:src|href)="(/_next/[^"]+)"', client.get("/").text)
    assert assets
    for asset in assets:
        assert client.get(asset).status_code == 200


def test_unknown_api_path_returns_404():
    assert client.get("/api/nope").status_code == 404
