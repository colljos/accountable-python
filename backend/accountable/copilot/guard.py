"""What the Copilot may do, decided from values alone and never by the model (Z16 to Z20).

Plain functions of a call, the approval and how much this message has already done, so a test
can fix any input and the check needs no OpenRouter key.
"""

import re
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from accountable.copilot.tools import TOOLS, Tool

MAX_CHANGES = 5
MAX_CALLS = 12


@dataclass(frozen=True)
class Call:
    id: str
    name: str
    arguments: Mapping[str, Any]


@dataclass(frozen=True)
class Approval:
    """The teammate's answer to a change card, for one call."""

    call_id: str
    approved: bool
    call: Mapping[str, Any] | None = None
    """The call as the card showed it, if the browser sends it back, so a changed call can be seen."""


@dataclass(frozen=True)
class Run:
    tool: Tool


@dataclass(frozen=True)
class Ask:
    """A change that needs the teammate's answer first."""

    tool: Tool


@dataclass(frozen=True)
class Cancelled:
    tool: Tool


@dataclass(frozen=True)
class Refuse:
    words: str


@dataclass(frozen=True)
class Limit:
    words: str


Decision = Run | Ask | Cancelled | Refuse | Limit

THAT_ISNT_ALLOWED = "That isn't something the Copilot can do."

# What it never does (Z17) or can't do (Z18), checked against the name the model gave, with where to do it by hand.
REFUSALS: list[tuple[str, str]] = [
    (r"payment|pay_inv|record_pay", "The Copilot never records or deletes a payment. Do that on the invoice's page."),
    (r"issue|void", "The Copilot never issues or voids an invoice. Do that on the invoice's page."),
    (
        r"bill.*(paid|unpaid|pay)|(paid|unpaid|pay).*bill",
        "The Copilot never marks a bill paid or unpaid. Do that on the bill's page in Bills.",
    ),
    (r"delete|remove|destroy|erase", "The Copilot never deletes a record. Delete it from its own page."),
    (
        r"bulk|batch|every|(^|_)all(_|$)|many|mass",
        "The Copilot changes one record at a time, never many in one request.",
    ),
    (r"bill", "The Copilot can't add or edit a bill. Use Bills."),
    (
        r"(send|accept|decline).*quote|quote.*(send|accept|decline)",
        "The Copilot can't send, accept or decline a quote. Do that on the quote's page.",
    ),
    (r"setting", "The Copilot can't change the company settings. Use Company settings in the menu."),
]

LIMIT_CALLS = "The Copilot has made the most calls it makes for one message. Ask again for what's left."
LIMIT_CHANGES = "The Copilot has asked for the most changes it makes for one message. Ask again for what's left."
ALTERED = "The change was altered after you were asked, so it wasn't made."


def refusal_for(name: str) -> str:
    for pattern, words in REFUSALS:
        if re.search(pattern, name.lower()):
            return words
    return THAT_ISNT_ALLOWED


def decide(call: Call, *, earlier_calls: int, earlier_changes: int, approval: Approval | None) -> Decision:
    """Whether this call runs now, waits for the teammate, or is refused, given what the message has done so far."""
    tool = TOOLS.get(call.name)
    if tool is None:
        return Refuse(refusal_for(call.name))
    if earlier_calls >= MAX_CALLS:
        return Limit(LIMIT_CALLS)
    if not tool.changes:
        return Run(tool)
    if earlier_changes >= MAX_CHANGES:
        return Limit(LIMIT_CHANGES)
    return _answered(call, tool, approval)


def _answered(call: Call, tool: Tool, approval: Approval | None) -> Decision:
    if approval is None or approval.call_id != call.id:
        return Ask(tool)
    if approval.call is not None and not _same(call, approval.call):
        return Refuse(ALTERED)
    return Run(tool) if approval.approved else Cancelled(tool)


def _same(call: Call, shown: Mapping[str, Any]) -> bool:
    return shown.get("name") == call.name and shown.get("arguments") == call.arguments
