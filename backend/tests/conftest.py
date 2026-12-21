from functools import partial

import httpx2
import pytest
from fastapi.testclient import TestClient
from openai import OpenAI

from app import ai, db
from app.main import app


@pytest.fixture(autouse=True)
def database(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setattr(db, "DATABASE_PATH", path)
    return path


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
def openrouter(monkeypatch):
    """Answer AI requests with a handler instead of the network."""
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")

    def use(handler):
        http_client = httpx2.Client(transport=httpx2.MockTransport(handler))
        monkeypatch.setattr(ai, "OpenAI", partial(OpenAI, http_client=http_client))

    return use


def completion(content):
    message = {"role": "assistant", "content": content}
    choice = {"index": 0, "finish_reason": "stop", "message": message}
    return {
        "id": "gen-1",
        "object": "chat.completion",
        "created": 0,
        "model": ai.MODEL,
        "choices": [choice],
    }
