import json

import httpx2
import pytest
from pydantic import BaseModel, ConfigDict

from app import ai
from conftest import api_error, completion

SYSTEM = "Answer the question."
QUESTION = [{"role": "user", "content": "What is 2+2?"}]


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: str


def test_request_and_reply(claude):
    requests = []

    def handler(request):
        requests.append(request)
        return httpx2.Response(200, json=completion('{"answer": "4"}'))

    claude(handler)
    assert ai.ask(SYSTEM, QUESTION, Answer) == Answer(answer="4")

    [request] = requests
    assert str(request.url) == "https://api.anthropic.com/v1/messages"
    assert request.headers["authorization"] == "Bearer test-key"
    assert json.loads(request.content) == {
        "model": ai.MODEL,
        "max_tokens": 16_000,
        "thinking": {"type": "disabled"},
        "system": SYSTEM,
        "messages": QUESTION,
        "output_config": {
            "format": {
                "type": "json_schema",
                "schema": {
                    "title": "Answer",
                    "type": "object",
                    "properties": {"answer": {"title": "Answer", "type": "string"}},
                    "required": ["answer"],
                    "additionalProperties": False,
                },
            }
        },
    }


@pytest.mark.parametrize("key", [None, ""])
def test_missing_key(monkeypatch, key):
    if key is None:
        monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    else:
        monkeypatch.setenv("ANTHROPIC_API_KEY", key)
    with pytest.raises(ai.AIError, match="ANTHROPIC_API_KEY is not set"):
        ai.ask(SYSTEM, QUESTION, Answer)


@pytest.mark.parametrize("status", [400, 401, 500, 529])
def test_error_status(claude, status):
    claude(lambda request: api_error(status))
    with pytest.raises(ai.AIError, match=f"failed with status {status}"):
        ai.ask(SYSTEM, QUESTION, Answer)


@pytest.mark.parametrize(
    "response",
    [
        api_error(402, "billing_error"),
        api_error(
            400,
            "invalid_request_error",
            "Your credit balance is too low to access the Anthropic API.",
        ),
        api_error(
            400,
            "invalid_request_error",
            "You have reached your specified API usage limits.",
        ),
        api_error(
            429,
            "rate_limit_error",
            details={"error_code": "enforced_spend_limit_reached"},
        ),
    ],
)
def test_no_credit(claude, response):
    claude(lambda request: response)
    with pytest.raises(ai.AIError, match="no credit left"):
        ai.ask(SYSTEM, QUESTION, Answer)


def test_too_many_requests(claude):
    claude(lambda request: api_error(429, "rate_limit_error"))
    with pytest.raises(ai.AIError, match="too many requests"):
        ai.ask(SYSTEM, QUESTION, Answer)


def test_no_connection(claude):
    def handler(request):
        raise httpx2.ConnectError("failed", request=request)

    claude(handler)
    with pytest.raises(ai.AIError, match="could not be reached"):
        ai.ask(SYSTEM, QUESTION, Answer)


@pytest.mark.parametrize(
    "body", [{"error": {"code": 502, "message": "Provider down"}}, completion(None)]
)
def test_empty_response(claude, body):
    claude(lambda request: httpx2.Response(200, json=body))
    with pytest.raises(ai.AIError, match="empty response"):
        ai.ask(SYSTEM, QUESTION, Answer)


@pytest.mark.parametrize("content", ["4", '{"answer": ', '{"other": "4"}'])
def test_malformed_output(claude, content):
    claude(lambda request: httpx2.Response(200, json=completion(content)))
    with pytest.raises(ai.AIError, match="wrong format"):
        ai.ask(SYSTEM, QUESTION, Answer)


# The text is a complete answer, so only the stop reason shows that it is unusable.
@pytest.mark.parametrize(
    ("stop_reason", "error"),
    [
        ("max_tokens", "cut off"),
        ("model_context_window_exceeded", "cut off"),
        ("refusal", "refused"),
        ("schema_enforcement_failed", "wrong format"),
        ("something_new", "did not finish"),
    ],
)
def test_stopped_early(claude, stop_reason, error):
    body = completion('{"answer": "4"}', stop_reason)
    claude(lambda request: httpx2.Response(200, json=body))
    with pytest.raises(ai.AIError, match=error):
        ai.ask(SYSTEM, QUESTION, Answer)


@pytest.mark.live
def test_live_two_plus_two():
    assert "4" in ai.ask(SYSTEM, QUESTION, Answer).answer


def test_timeout_is_not_retried(claude):
    requests = []

    def handler(request):
        requests.append(request)
        raise httpx2.ReadTimeout("Too slow", request=request)

    claude(handler)
    with pytest.raises(ai.AIError, match="took too long"):
        ai.ask(SYSTEM, QUESTION, Answer)
    assert len(requests) == 1


@pytest.mark.parametrize("content_type", ["application/json", "text/html"])
def test_unreadable_response(claude, content_type):
    claude(
        lambda request: httpx2.Response(
            200, text="<html>", headers={"content-type": content_type}
        )
    )
    with pytest.raises(ai.AIError, match="unreadable"):
        ai.ask(SYSTEM, QUESTION, Answer)
