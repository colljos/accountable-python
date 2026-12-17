"""The one call to OpenRouter's chat completions, and how its answers become warnings (Z21, Z26).

The key goes in the request's header and nowhere else: not in a message, a log or an error.
"""

from typing import Any

import httpx

from accountable.settings import OpenRouter

TIMEOUT_SECONDS = 60.0

TOO_LONG_HINTS = ("context", "too long", "maximum", "token")
MODEL_HINTS = ("tool", "model", "function")


class ModelProblem(Exception):
    """OpenRouter or the model failed, in one of the ways Z26 names. Carries no detail, so it can't carry the key."""

    def __init__(self, kind: str) -> None:
        super().__init__(kind)
        self.kind = kind


def problem_for(status: int, words: str) -> str:
    """Which warning an error status means, from the status and what OpenRouter said."""
    words = words.lower()
    if status in (401, 403):
        return "bad_key"
    if status in (402, 429):
        return "limit_reached"
    if status in (400, 404):
        return _bad_request(status, words)
    return "unreachable"


def _bad_request(status: int, words: str) -> str:
    if any(hint in words for hint in TOO_LONG_HINTS) and "tool" not in words:
        return "too_long"
    if status == 404 or any(hint in words for hint in MODEL_HINTS):
        return "bad_model"
    return "unreachable"


def _error_of(body: Any) -> dict[str, Any] | None:
    error = body.get("error") if isinstance(body, dict) else None
    return error if isinstance(error, dict) else None


class Provider:
    def __init__(self, settings: OpenRouter, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._settings = settings
        self._transport = transport

    async def complete(self, messages: list[dict[str, Any]], tools: list[dict[str, Any]]) -> dict[str, Any]:
        """The model's next message, or ModelProblem."""
        body = {"model": self._settings.model, "messages": messages, "tools": tools}
        headers = {"Authorization": f"Bearer {self._settings.api_key}"}
        try:
            async with httpx.AsyncClient(transport=self._transport, timeout=TIMEOUT_SECONDS) as client:
                reply = await client.post(f"{self._settings.base_url}/chat/completions", json=body, headers=headers)
        except httpx.HTTPError:
            raise ModelProblem("unreachable") from None
        return self._message(reply)

    @staticmethod
    def _message(reply: httpx.Response) -> dict[str, Any]:
        try:
            body = reply.json()
        except ValueError:
            raise ModelProblem("unreachable") from None
        error = _error_of(body)
        if reply.status_code >= 400 or error is not None:
            code = error.get("code") if error else None
            status = reply.status_code if reply.status_code >= 400 else code
            words = str(error.get("message", "")) if error else ""
            raise ModelProblem(problem_for(status if isinstance(status, int) else 500, words))
        try:
            message = body["choices"][0]["message"]
        except (KeyError, IndexError, TypeError):
            raise ModelProblem("unreachable") from None
        if not isinstance(message, dict):
            raise ModelProblem("unreachable")
        return message
