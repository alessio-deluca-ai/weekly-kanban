import json

import httpx2
import pytest
from pydantic import BaseModel, ConfigDict

from app import ai
from conftest import completion

QUESTION = [{"role": "user", "content": "What is 2+2?"}]


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: str


def test_request_and_reply(openrouter):
    requests = []

    def handler(request):
        requests.append(request)
        return httpx2.Response(200, json=completion('{"answer": "4"}'))

    openrouter(handler)
    assert ai.ask(QUESTION, Answer) == Answer(answer="4")

    [request] = requests
    assert str(request.url) == "https://openrouter.ai/api/v1/chat/completions"
    assert request.headers["authorization"] == "Bearer test-key"
    assert json.loads(request.content) == {
        "model": "openai/gpt-oss-120b",
        "messages": QUESTION,
        "response_format": {
            "type": "json_schema",
            "json_schema": {
                "name": "Answer",
                "strict": True,
                "schema": {
                    "title": "Answer",
                    "type": "object",
                    "properties": {"answer": {"title": "Answer", "type": "string"}},
                    "required": ["answer"],
                    "additionalProperties": False,
                },
            },
        },
        "provider": {"require_parameters": True},
    }


@pytest.mark.parametrize("key", [None, ""])
def test_missing_key(monkeypatch, key):
    if key is None:
        monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    else:
        monkeypatch.setenv("OPENROUTER_API_KEY", key)
    with pytest.raises(ai.AIError, match="OPENROUTER_API_KEY is not set"):
        ai.ask(QUESTION, Answer)


@pytest.mark.parametrize("status", [401, 402, 429, 500])
def test_error_status(openrouter, status):
    openrouter(lambda request: httpx2.Response(status, json={"error": "upstream"}))
    with pytest.raises(ai.AIError, match=f"failed with status {status}"):
        ai.ask(QUESTION, Answer)


@pytest.mark.parametrize("failure", [httpx2.ConnectError, httpx2.ReadTimeout])
def test_connection_failure(openrouter, failure):
    def handler(request):
        raise failure("failed", request=request)

    openrouter(handler)
    with pytest.raises(ai.AIError, match="could not be reached"):
        ai.ask(QUESTION, Answer)


@pytest.mark.parametrize(
    "body", [{"error": {"code": 502, "message": "Provider down"}}, completion(None)]
)
def test_empty_response(openrouter, body):
    openrouter(lambda request: httpx2.Response(200, json=body))
    with pytest.raises(ai.AIError, match="empty response"):
        ai.ask(QUESTION, Answer)


@pytest.mark.parametrize("content", ["4", '{"answer": ', '{"other": "4"}'])
def test_malformed_output(openrouter, content):
    openrouter(lambda request: httpx2.Response(200, json=completion(content)))
    with pytest.raises(ai.AIError, match="wrong format"):
        ai.ask(QUESTION, Answer)


@pytest.mark.live
def test_live_two_plus_two():
    assert "4" in ai.ask(QUESTION, Answer).answer


def test_timeout_is_not_retried(openrouter):
    requests = []

    def handler(request):
        requests.append(request)
        raise httpx2.ReadTimeout("Too slow", request=request)

    openrouter(handler)
    with pytest.raises(ai.AIError, match="could not be reached"):
        ai.ask(QUESTION, Answer)
    assert len(requests) == 1


@pytest.mark.parametrize("content_type", ["application/json", "text/html"])
def test_unreadable_response(openrouter, content_type):
    openrouter(
        lambda request: httpx2.Response(
            200, text="<html>", headers={"content-type": content_type}
        )
    )
    with pytest.raises(ai.AIError, match="unreadable"):
        ai.ask(QUESTION, Answer)
