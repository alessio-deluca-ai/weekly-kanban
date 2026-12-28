import os
from json import JSONDecodeError

from anthropic import (
    Anthropic,
    AnthropicError,
    APIStatusError,
    APITimeoutError,
    RateLimitError,
)
from anthropic.types import MessageParam
from pydantic import BaseModel, ValidationError

MODEL = "claude-haiku-5-5"
MAX_TOKENS = 16_000
TIMEOUT_SECONDS = 60

CUT_OFF = "The AI's answer was too long and was cut off. Please ask for less at once."
WRONG_FORMAT = "The AI returned an answer in the wrong format. Please try again."
STOP_ERRORS = {
    "max_tokens": CUT_OFF,
    "model_context_window_exceeded": CUT_OFF,
    "refusal": "The AI refused to answer this request. Please ask in a different way.",
    "schema_enforcement_failed": WRONG_FORMAT,
}


class AIError(Exception):
    """The AI could not answer. The message is safe to show to the user."""


def is_out_of_credit(error: APIStatusError) -> bool:
    """Whether the account has no credit left or has reached a spend limit."""
    # The API has no code for two of these cases, so only the text tells them apart.
    text = error.api_message or ""
    return (
        error.status_code == 402
        or error.error_code == "enforced_spend_limit_reached"
        or "credit balance is too low" in text
        or "API usage limits" in text
    )


def ask[T: BaseModel](
    system: str, messages: list[MessageParam], answer_type: type[T]
) -> T:
    """Ask the AI for an answer in the shape of answer_type.

    Strict schemas need answer_type to forbid extra fields and have no defaults.
    """
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise AIError("ANTHROPIC_API_KEY is not set")

    # The board is locked while the user waits, so fail after one attempt.
    client = Anthropic(api_key=api_key, timeout=TIMEOUT_SECONDS, max_retries=0)
    try:
        # Not parse(), which hides why the AI stopped if the answer is cut short.
        message = client.messages.create(
            model=MODEL,
            max_tokens=MAX_TOKENS,
            thinking={"type": "disabled"},
            system=system,
            messages=messages,
            output_config={
                "format": {
                    "type": "json_schema",
                    "schema": answer_type.model_json_schema(),
                }
            },
        )
    except APITimeoutError as error:
        raise AIError("The AI took too long to answer. Please try again.") from error
    except APIStatusError as error:
        if is_out_of_credit(error):
            raise AIError(
                "The AI account has no credit left or has reached its spend limit"
            ) from error
        if isinstance(error, RateLimitError):
            raise AIError(
                "The AI is getting too many requests. Please try again in a minute."
            ) from error
        raise AIError(f"The AI request failed with status {error.status_code}") from error
    except AnthropicError as error:
        raise AIError(
            "The AI service could not be reached. Please check the internet connection."
        ) from error
    except JSONDecodeError as error:
        raise AIError("The AI service returned an unreadable response") from error

    # The library returns the raw text when the response is not labelled as JSON.
    if isinstance(message, str):
        raise AIError("The AI service returned an unreadable response")
    if message.stop_reason in STOP_ERRORS:
        raise AIError(STOP_ERRORS[message.stop_reason])
    blocks = message.content or []
    text = "".join(block.text for block in blocks if block.type == "text")
    if message.stop_reason != "end_turn" or not text:
        raise AIError("The AI returned an empty response or did not finish it")
    try:
        return answer_type.model_validate_json(text)
    except ValidationError as error:
        raise AIError(WRONG_FORMAT) from error
