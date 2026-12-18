"""A stand-in for OpenRouter, playing shared/copilot-scenarios.json as the model's answers, in order.

It's an httpx transport, so no test opens a socket or waits: a timeout is an error raised at once (Z25).
"""

import json
from pathlib import Path
from typing import Any

import httpx

SCENARIOS = Path(__file__).resolve().parents[2] / "shared" / "copilot-scenarios.json"


def fill(value: Any, values: dict[str, Any]) -> Any:
    """The value with each {{name}} replaced. A string that is only a name takes the value as it is, so a number stays one."""
    if isinstance(value, str):
        whole = value.startswith("{{") and value.endswith("}}") and value.count("{{") == 1
        if whole:
            return values[value[2:-2]]
        for name, given in values.items():
            value = value.replace("{{" + name + "}}", str(given))
        return value
    if isinstance(value, list):
        return [fill(item, values) for item in value]
    if isinstance(value, dict):
        return {key: fill(item, values) for key, item in value.items()}
    return value


class FakeProvider:
    def __init__(self) -> None:
        self.requests: list[dict[str, Any]] = []
        """What the backend sent for each call to the model: its body, and the Authorization header as 'headers'."""
        self._replies: list[dict[str, Any]] = []
        self._played = 0

    def play(self, scenario: str, **values: Any) -> None:
        scenarios = json.loads(SCENARIOS.read_text())
        self._replies = fill(scenarios[scenario], values)
        self._played = 0
        self.requests.clear()

    @property
    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self._answer)

    def _answer(self, request: httpx.Request) -> httpx.Response:
        self.requests.append({**json.loads(request.content), "headers": dict(request.headers)})
        assert self._played < len(self._replies), "The scenario has no more replies, but the model was asked again."
        reply = self._replies[self._played]
        self._played += 1
        if "fail" in reply:
            return self._fail(reply["fail"], request)
        if "status" in reply:
            return httpx.Response(reply["status"], json=reply["body"])
        return httpx.Response(200, json={"choices": [{"message": self._message(reply, self._played)}]})

    @staticmethod
    def _fail(how: str, request: httpx.Request) -> httpx.Response:
        if how == "connect":
            raise httpx.ConnectError("refused", request=request)
        if how == "timeout":
            raise httpx.ReadTimeout("timed out", request=request)
        return httpx.Response(200, text="this is not what the model sends")

    @staticmethod
    def _message(reply: dict[str, Any], number: int) -> dict[str, Any]:
        message: dict[str, Any] = {"role": "assistant", "content": reply.get("text")}
        if reply.get("calls"):
            message["tool_calls"] = [
                {
                    "id": call.get("id", f"call_{number}_{index}"),
                    "type": "function",
                    "function": {"name": call["name"], "arguments": json.dumps(call["arguments"])},
                }
                for index, call in enumerate(reply["calls"], start=1)
            ]
        return message
