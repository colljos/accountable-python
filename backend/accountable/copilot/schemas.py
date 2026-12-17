"""What the Copilot's routes take and send: the request, and the events of the stream (backend.md)."""

import json
from dataclasses import dataclass, field
from typing import Any, Literal

from pydantic import BaseModel

from accountable import api

FIELD_MESSAGES = {
    "messages": "Check the conversation",
    "role": "Check the conversation",
    "approval": "Check the answer to the change",
    "call_id": "Check the call",
}

MAX_QUESTION = 4000

WARNING_WORDS: dict[str, str] = {
    "no_key": "Copilot needs an OpenRouter key. Set OPENROUTER_API_KEY, then restart Accountable.",
    "bad_key": "OpenRouter didn't accept the key. Check OPENROUTER_API_KEY, then restart Accountable.",
    "bad_model": (
        'OpenRouter can\'t use the model "{model}". Check OPENROUTER_MODEL, or remove it to use openrouter/free.'
    ),
    "too_long": "This conversation is too long for the model. Start a new conversation.",
    "limit_reached": "OpenRouter's limit for this key has been reached. Try again later, or check the key's credit.",
    "unreachable": "Couldn't reach OpenRouter. Try again.",
}


class ApprovalAnswer(api.Request):
    """The teammate's answer to the change card just shown."""

    call_id: str
    approved: bool
    call: dict[str, Any] | None = None


class Message(api.Request):
    """One message of the conversation, as the model's chat completions takes it."""

    role: Literal["user", "assistant", "tool"]
    content: str | None = None
    tool_calls: list[dict[str, Any]] | None = None
    tool_call_id: str | None = None


class Chat(api.Request):
    messages: list[Message]
    approval: ApprovalAnswer | None = None


class Status(BaseModel):
    ready: bool
    model: str
    problem: Literal["no_key"] | None = None


@dataclass(frozen=True)
class Event:
    """One line of the stream. `kind` says which of backend.md's events it is."""

    kind: str
    data: dict[str, Any] = field(default_factory=dict)

    def line(self) -> str:
        return json.dumps({"kind": self.kind, **self.data}, separators=(",", ":")) + "\n"


def warning(kind: str, model: str) -> Event:
    return Event("warning", {"problem": kind, "text": WARNING_WORDS[kind].format(model=model)})
