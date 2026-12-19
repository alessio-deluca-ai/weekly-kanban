import json
from functools import partial

import httpx2
import pytest
from openai import OpenAI

from app import ai

QUESTION = [{"role": "user", "content": "What is 2+2?"}]


@pytest.fixture
def openrouter(monkeypatch):
    """Answer AI requests with a handler instead of the network."""
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")

    def use(handler):
        http_client = httpx2.Client(transport=httpx2.MockTransport(handler))
        monkeypatch.setattr(
            ai, "OpenAI", partial(OpenAI, http_client=http_client, max_retries=0)
        )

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


def test_request_and_reply(openrouter):
    requests = []

    def handler(request):
        requests.append(request)
        return httpx2.Response(200, json=completion("4"))

    openrouter(handler)
    assert ai.ask(QUESTION) == "4"

    [request] = requests
    assert str(request.url) == "https://openrouter.ai/api/v1/chat/completions"
    assert request.headers["authorization"] == "Bearer test-key"
    assert json.loads(request.content) == {
        "model": "openai/gpt-oss-120b",
        "messages": QUESTION,
    }


@pytest.mark.parametrize("key", [None, ""])
def test_missing_key(monkeypatch, key):
    if key is None:
        monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    else:
        monkeypatch.setenv("OPENROUTER_API_KEY", key)
    with pytest.raises(ai.AIError, match="OPENROUTER_API_KEY is not set"):
        ai.ask(QUESTION)


@pytest.mark.parametrize("status", [401, 402, 429, 500])
def test_error_status(openrouter, status):
    openrouter(lambda request: httpx2.Response(status, json={"error": "upstream"}))
    with pytest.raises(ai.AIError, match=f"failed with status {status}"):
        ai.ask(QUESTION)


@pytest.mark.parametrize("failure", [httpx2.ConnectError, httpx2.ReadTimeout])
def test_connection_failure(openrouter, failure):
    def handler(request):
        raise failure("failed", request=request)

    openrouter(handler)
    with pytest.raises(ai.AIError, match="could not be reached"):
        ai.ask(QUESTION)


@pytest.mark.parametrize(
    "body", [{"error": {"code": 502, "message": "Provider down"}}, completion(None)]
)
def test_empty_response(openrouter, body):
    openrouter(lambda request: httpx2.Response(200, json=body))
    with pytest.raises(ai.AIError, match="empty response"):
        ai.ask(QUESTION)


@pytest.mark.live
def test_live_two_plus_two():
    assert "4" in ai.ask(QUESTION)
