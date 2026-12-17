"""The Copilot's two routes (Z21 to Z31). It keeps no records and holds nothing."""

from collections.abc import AsyncIterator
from typing import Annotated

import httpx
from fastapi import APIRouter, Header, Request
from fastapi.responses import StreamingResponse

from accountable import api, settings
from accountable.copilot import guard
from accountable.copilot.loop import AppCalls, Loop
from accountable.copilot.provider import Provider
from accountable.copilot.schemas import Chat, Event, Status, warning

router = APIRouter(prefix="/copilot")


@router.get("")
def status() -> Status:
    """Whether a key is set, and which model, with no call to OpenRouter (Z23, Z26)."""
    chosen = settings.openrouter()
    if chosen.api_key is None:
        return Status(ready=False, model=chosen.model, problem="no_key")
    return Status(ready=True, model=chosen.model)


@router.post("/chat")
async def chat(
    body: Chat, request: Request, today: api.Today, authorization: Annotated[str, Header()]
) -> StreamingResponse:
    """The conversation's next events, one JSON object a line, always with a 200 (Z28)."""
    chosen = settings.openrouter()
    if chosen.api_key is None:
        return _stream(_alone(warning("no_key", chosen.model)))
    transport: httpx.AsyncBaseTransport | None = getattr(request.app.state, "model_transport", None)
    answer = body.approval
    approval = guard.Approval(answer.call_id, answer.approved, answer.call) if answer else None
    loop = Loop(
        model=Provider(chosen, transport),
        model_name=chosen.model,
        calls=AppCalls(request.app, authorization),
        today=today,
        messages=[message.model_dump(exclude_none=True) for message in body.messages],
        approval=approval,
    )
    return _stream(loop.run())


async def _alone(event: Event) -> AsyncIterator[Event]:
    yield event


def _stream(events: AsyncIterator[Event]) -> StreamingResponse:
    async def lines() -> AsyncIterator[str]:
        async for event in events:
            yield event.line()

    return StreamingResponse(lines(), media_type="application/x-ndjson", headers={"Cache-Control": "no-cache"})
