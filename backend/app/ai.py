import os
from json import JSONDecodeError

from openai import APIStatusError, OpenAI, OpenAIError
from openai.types.chat import ChatCompletionMessageParam
from pydantic import BaseModel, ValidationError

BASE_URL = "https://openrouter.ai/api/v1"
MODEL = "openai/gpt-oss-120b"
TIMEOUT_SECONDS = 60


class AIError(Exception):
    """The AI could not answer. The message is safe to show to the user."""


def ask[T: BaseModel](
    messages: list[ChatCompletionMessageParam], answer_type: type[T]
) -> T:
    """Ask the AI for an answer in the shape of answer_type.

    Strict schemas need answer_type to forbid extra fields and have no defaults.
    """
    api_key = os.environ.get("OPENROUTER_API_KEY")
    if not api_key:
        raise AIError("OPENROUTER_API_KEY is not set")

    # The board is locked while the user waits, so fail after one attempt.
    client = OpenAI(
        base_url=BASE_URL, api_key=api_key, timeout=TIMEOUT_SECONDS, max_retries=0
    )
    try:
        completion = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            response_format={
                "type": "json_schema",
                "json_schema": {
                    "name": answer_type.__name__,
                    "strict": True,
                    "schema": answer_type.model_json_schema(),
                },
            },
            # Only use providers that support structured outputs.
            extra_body={"provider": {"require_parameters": True}},
        )
    except APIStatusError as error:
        raise AIError(f"The AI request failed with status {error.status_code}") from error
    except OpenAIError as error:
        raise AIError("The AI service could not be reached") from error
    except JSONDecodeError as error:
        raise AIError("The AI service returned an unreadable response") from error

    # The library returns the raw text when the response is not labelled as JSON.
    if isinstance(completion, str):
        raise AIError("The AI service returned an unreadable response")
    # OpenRouter can report a provider failure as a 200 response without choices.
    if not completion.choices or not completion.choices[0].message.content:
        raise AIError("The AI returned an empty response")
    try:
        return answer_type.model_validate_json(completion.choices[0].message.content)
    except ValidationError as error:
        raise AIError("The AI returned an answer in the wrong format") from error
