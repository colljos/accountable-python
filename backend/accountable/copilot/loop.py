"""The Copilot's conversation loop (Z7 to Z20).

It asks the model, runs each read the model asks for through the app itself, and stops at a change that
needs the teammate's answer, at the model's reply, or at a limit. It keeps nothing between requests: the
browser sends the conversation back each time (Z31).
"""

import json
from collections.abc import AsyncIterator, Mapping, Sequence
from datetime import date
from typing import Any, Protocol

import httpx
from fastapi import FastAPI

from accountable.copilot import guard, prompt, tools
from accountable.copilot.provider import ModelProblem
from accountable.copilot.schemas import Event, warning
from accountable.copilot.tools import BadArguments

MAX_ROWS = 25
MAX_CHARACTERS = 500
CUT = "… (cut)"
NOT_MADE = "Not made: the teammate moved on before it was answered."
CANCELLED = "The teammate cancelled this change, so it was not made."


class Model(Protocol):
    async def complete(self, messages: list[dict[str, Any]], tools: list[dict[str, Any]]) -> dict[str, Any]: ...


class AppCalls:
    """Calls to the app's own routes, in the same process, as the teammate who asked (Z19)."""

    def __init__(self, app: FastAPI, authorization: str) -> None:
        # From this computer, as the local copy's sign-in requires, and for localhost, as the host check requires.
        self._transport = httpx.ASGITransport(app=app, client=("127.0.0.1", 50000))
        self._authorization = authorization

    async def send(self, method: str, path: str, body: Mapping[str, Any] | None = None) -> httpx.Response:
        async with httpx.AsyncClient(
            transport=self._transport, base_url="http://localhost", headers={"Authorization": self._authorization}
        ) as client:
            return await client.request(method, path, json=body)

    async def lookup(self, path: str) -> Mapping[str, Any] | None:
        reply = await self.send("GET", path)
        body = reply.json() if reply.status_code == 200 else None
        return body if isinstance(body, dict) else None


def shorten(value: Any) -> Any:
    """What the model is shown: a long list cut to 25 rows with its total, and long text cut at 500 characters (Z9)."""
    if isinstance(value, str):
        return value if len(value) <= MAX_CHARACTERS else value[:MAX_CHARACTERS] + CUT
    if isinstance(value, list):
        rows = [shorten(row) for row in value[:MAX_ROWS]]
        return rows if len(value) <= MAX_ROWS else {"total": len(value), "shown": MAX_ROWS, "rows": rows}
    if isinstance(value, dict):
        return {key: shorten(item) for key, item in value.items()}
    return value


def _words_of(reply: httpx.Response) -> str:
    """What the API said was wrong, in its own words, with a field's message beside its name."""
    try:
        body = reply.json()
    except ValueError:
        return f"The API answered {reply.status_code}."
    detail = body.get("detail") if isinstance(body, dict) else None
    fields = body.get("fields") if isinstance(body, dict) else None
    parts = [detail] if isinstance(detail, str) else []
    if isinstance(fields, dict):
        parts += [f"{name}: {message}" for name, message in fields.items()]
    return " ".join(parts) or f"The API answered {reply.status_code}."


def _clean(message: Mapping[str, Any], position: int) -> dict[str, Any]:
    """The model's message as the conversation keeps it: only what chat completions needs back."""
    kept: dict[str, Any] = {"role": "assistant", "content": message.get("content")}
    raw_calls = message.get("tool_calls")
    if isinstance(raw_calls, list) and raw_calls:
        kept["tool_calls"] = [_clean_call(call, position, number) for number, call in enumerate(raw_calls, start=1)]
    return kept


def _clean_call(call: Mapping[str, Any], position: int, number: int) -> dict[str, Any]:
    raw = call.get("function")
    function: Mapping[str, Any] = raw if isinstance(raw, dict) else {}
    arguments = function.get("arguments", "{}")
    return {
        "id": str(call.get("id") or f"call_{position}_{number}"),
        "type": "function",
        "function": {
            "name": str(function.get("name", "")),
            "arguments": arguments if isinstance(arguments, str) else json.dumps(arguments),
        },
    }


def _parse(raw: Mapping[str, Any]) -> guard.Call | None:
    """The call as the guard sees it, or None if its arguments aren't a JSON object."""
    function = raw["function"]
    try:
        arguments = json.loads(function["arguments"] or "{}")
    except ValueError:
        return None
    return guard.Call(raw["id"], function["name"], arguments) if isinstance(arguments, dict) else None


def _answer_left_calls(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Gives a "not made" reply to each call the teammate moved on from, so the model never gets a call with no reply.

    A Stop or a lost connection can leave a call unanswered in the browser's history. The calls of the last assistant
    message that no user message follows are left alone: they are the ones still waiting (Z14).
    """
    last_user = max((i for i, message in enumerate(messages) if message["role"] == "user"), default=-1)
    repaired: list[dict[str, Any]] = []
    for index, message in enumerate(messages):
        repaired.append(message)
        calls = message.get("tool_calls") if message["role"] == "assistant" else None
        if not calls or index > last_user:
            continue
        following = []
        for later in messages[index + 1 :]:
            if later["role"] != "tool":
                break
            following.append(later.get("tool_call_id"))
        repaired += [
            {"role": "tool", "tool_call_id": call["id"], "content": NOT_MADE}
            for call in calls
            if call["id"] not in following
        ]
    return repaired


class Loop:
    def __init__(
        self,
        *,
        model: Model,
        model_name: str,
        calls: AppCalls,
        today: date,
        messages: Sequence[Mapping[str, Any]],
        approval: guard.Approval | None,
    ) -> None:
        self._model = model
        self._model_name = model_name
        self._calls = calls
        self._today = today
        self._messages = _answer_left_calls([dict(message) for message in messages])
        self._new: list[dict[str, Any]] = []
        self._approval = approval
        self._halted = False

    async def run(self) -> AsyncIterator[Event]:
        try:
            async for event in self._steps():
                yield event
        except ModelProblem as problem:
            # Keep what was done before the failure, so Try again doesn't propose a change that already ran (Z14, Z27).
            if self._new:
                yield Event("done", {"messages": self._new})
            yield warning(problem.kind, self._model_name)
            return
        yield Event("done", {"messages": self._new})

    async def _steps(self) -> AsyncIterator[Event]:
        while not self._halted:
            pending = self._unanswered()
            if pending:
                async for event in self._answer_pending(pending):
                    yield event
            elif self._messages and self._messages[-1]["role"] != "assistant":
                async for event in self._ask_model():
                    yield event
            else:
                return

    async def _ask_model(self) -> AsyncIterator[Event]:
        system = {"role": "system", "content": prompt.instructions(self._today)}
        message = _clean(
            await self._model.complete([system, *self._messages], tools.definitions()), len(self._messages)
        )
        self._add(message)
        if "tool_calls" not in message:
            self._halted = True
            yield Event("text", {"text": message.get("content") or ""})

    async def _answer_pending(self, pending: list[dict[str, Any]]) -> AsyncIterator[Event]:
        for position, raw in enumerate(pending):
            async for event in self._handle(raw, later=pending[position + 1 :]):
                yield event
            if self._halted:
                return

    async def _handle(self, raw: dict[str, Any], later: list[dict[str, Any]]) -> AsyncIterator[Event]:
        call = _parse(raw)
        if call is None:
            yield Event("refused", {"call_id": raw["id"], "text": "That call wasn't understood, so it wasn't made."})
            self._reply(raw["id"], "Refused: the arguments weren't a JSON object.")
            return
        turn = self._this_message()
        decision = guard.decide(call, earlier_calls=turn.calls, earlier_changes=turn.changes, approval=self._approval)
        if isinstance(decision, guard.Refuse):
            yield Event("refused", {"call_id": call.id, "text": decision.words})
            self._reply(call.id, f"Refused: {decision.words}")
        elif isinstance(decision, guard.Limit):
            async for event in self._stop_at_limit(call, later, decision.words):
                yield event
        elif isinstance(decision, guard.Cancelled):
            self._approval = None
            self._reply(call.id, CANCELLED)
        elif isinstance(decision, guard.Ask):
            async for event in self._ask_teammate(call, decision.tool):
                yield event
        else:
            if decision.tool.changes:
                self._approval = None  # One approval is for one call, whatever id a later call carries (Z16).
            async for event in self._run(call, decision.tool):
                yield event

    async def _stop_at_limit(self, call: guard.Call, later: list[dict[str, Any]], words: str) -> AsyncIterator[Event]:
        yield Event("refused", {"call_id": call.id, "text": words})
        for raw in [{"id": call.id}, *later]:
            self._reply(raw["id"], "Not made: the limit for one message was reached.")
        self._add({"role": "assistant", "content": words})
        self._halted = True
        yield Event("text", {"text": words})

    async def _ask_teammate(self, call: guard.Call, tool: tools.Tool) -> AsyncIterator[Event]:
        try:
            text, details = await tools.describe(tool, call.arguments, self._calls.lookup)
        except BadArguments as problem:
            yield Event("refused", {"call_id": call.id, "text": f"That call wasn't understood: {problem}."})
            self._reply(call.id, f"Refused: {problem}.")
            return
        self._halted = True
        yield Event(
            "proposal",
            {
                "call_id": call.id,
                "button": tool.button,
                "text": text,
                "details": details,
                "call": {"name": call.name, "arguments": call.arguments},
            },
        )

    async def _run(self, call: guard.Call, tool: tools.Tool) -> AsyncIterator[Event]:
        try:
            path, body = tools.request_for(tool, call.arguments)
        except BadArguments as problem:
            yield Event("refused", {"call_id": call.id, "text": f"That call wasn't understood: {problem}."})
            self._reply(call.id, f"Refused: {problem}.")
            return
        yield Event("step", {"call_id": call.id, "text": tool.does, "method": tool.method, "path": path})
        reply = await self._calls.send(tool.method, path, body)
        if reply.status_code < 400:
            yield Event("step_done", {"call_id": call.id, "ok": True})
            self._reply(call.id, self._result(reply))
        else:
            words = _words_of(reply)
            yield Event("step_done", {"call_id": call.id, "ok": False, "message": words})
            self._reply(call.id, f"The API refused it ({reply.status_code}): {words}")

    @staticmethod
    def _result(reply: httpx.Response) -> str:
        if not reply.content:
            return "Done."
        return json.dumps(shorten(reply.json()), separators=(",", ":"))

    def _add(self, message: dict[str, Any]) -> None:
        self._messages.append(message)
        self._new.append(message)

    def _reply(self, call_id: str, content: str) -> None:
        self._add({"role": "tool", "tool_call_id": call_id, "content": content})

    def _unanswered(self) -> list[dict[str, Any]]:
        """The tool calls of the last assistant message that have no answer yet, in order."""
        last = next((index for index in range(len(self._messages) - 1, -1, -1) if self._is_asking(index)), None)
        if last is None:
            return []
        answered = {message.get("tool_call_id") for message in self._messages[last + 1 :] if message["role"] == "tool"}
        return [call for call in self._messages[last]["tool_calls"] if call["id"] not in answered]

    def _is_asking(self, index: int) -> bool:
        message = self._messages[index]
        return message["role"] == "assistant" and bool(message.get("tool_calls"))

    def _this_message(self) -> "_Turn":
        """What the teammate's latest message has led to so far (Z20)."""
        start = max((i for i, message in enumerate(self._messages) if message["role"] == "user"), default=-1)
        names: dict[str, str] = {}
        done = _Turn(0, 0)
        for message in self._messages[start + 1 :]:
            for call in message.get("tool_calls") or []:
                names[call["id"]] = call["function"]["name"]
            if message["role"] == "tool":
                known = tools.TOOLS.get(names.get(message.get("tool_call_id", ""), ""))
                done = _Turn(done.calls + 1, done.changes + (1 if known and known.changes else 0))
        return done


class _Turn:
    def __init__(self, calls: int, changes: int) -> None:
        self.calls = calls
        self.changes = changes
