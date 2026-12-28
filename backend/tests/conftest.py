from functools import partial

import httpx2
import pytest
from anthropic import Anthropic
from fastapi.testclient import TestClient

from app import ai, db
from app.main import app


@pytest.fixture(autouse=True)
def database(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setattr(db, "DATABASE_PATH", path)
    return path


@pytest.fixture(autouse=True)
def no_private_settings(monkeypatch):
    """No test can read the user's real tasks or calendar."""
    monkeypatch.delenv("GOOGLE_CALENDAR_ICS_URL", raising=False)
    monkeypatch.delenv("FREE_TIME_HOURS", raising=False)
    monkeypatch.delenv("LINEAR_API_KEY", raising=False)
    monkeypatch.delenv("LINEAR_DEMO", raising=False)
    monkeypatch.delenv("LINEAR_OPEN_IN_APP", raising=False)


# The demo board, which is the first one in a new database.
BOARD = "/api/boards/1"


def get_board(client, url=BOARD):
    return client.get(url).json()["board"]


def sign_in(client):
    client.post("/api/login", json={"username": "user", "password": "password"})


@pytest.fixture
def client():
    with TestClient(app) as client:
        sign_in(client)
        yield client


@pytest.fixture
def claude(monkeypatch):
    """Answer AI requests with a handler instead of the network."""
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")

    def use(handler):
        http_client = httpx2.Client(transport=httpx2.MockTransport(handler))
        fake = partial(Anthropic, http_client=http_client)
        monkeypatch.setattr(ai, "Anthropic", fake)

    return use


def completion(text, stop_reason="end_turn"):
    """A response from the Messages API. No text gives a response without content."""
    return {
        "id": "msg_1",
        "type": "message",
        "role": "assistant",
        "model": ai.MODEL,
        "content": [] if text is None else [{"type": "text", "text": text}],
        "stop_reason": stop_reason,
        "stop_sequence": None,
        "usage": {"input_tokens": 1, "output_tokens": 1},
    }


def api_error(status, type="api_error", message="Failed", **error):
    """An error response from the Messages API."""
    error = {"type": type, "message": message, **error}
    return httpx2.Response(status, json={"type": "error", "error": error})
