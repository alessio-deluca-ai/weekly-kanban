import os

from openai import APIStatusError, OpenAI, OpenAIError
from openai.types.chat import ChatCompletionMessageParam

BASE_URL = "https://openrouter.ai/api/v1"
MODEL = "openai/gpt-oss-120b"
TIMEOUT_SECONDS = 60


class AIError(Exception):
    """The AI could not answer. The message is safe to show to the user."""


def ask(messages: list[ChatCompletionMessageParam]) -> str:
    api_key = os.environ.get("OPENROUTER_API_KEY")
    if not api_key:
        raise AIError("OPENROUTER_API_KEY is not set")

    client = OpenAI(base_url=BASE_URL, api_key=api_key, timeout=TIMEOUT_SECONDS)
    try:
        completion = client.chat.completions.create(model=MODEL, messages=messages)
    except APIStatusError as error:
        raise AIError(f"The AI request failed with status {error.status_code}") from error
    except OpenAIError as error:
        raise AIError("The AI service could not be reached") from error

    # OpenRouter can report a provider failure as a 200 response without choices.
    if not completion.choices or not completion.choices[0].message.content:
        raise AIError("The AI returned an empty response")
    return completion.choices[0].message.content
