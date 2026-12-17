"""The fixed list of what the Copilot can read and change (Z8, Z10), and the words for each.

A tool is a name the model can call, the route it stands for, and, for a change, the button
that waits for the teammate. The model never names a route: it names a tool, so a call
outside this list has nowhere to go (Z19).
"""

import re
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote, urlencode

MAX_ID = 2**31 - 1
Lookup = Callable[[str], Awaitable[Mapping[str, Any] | None]]
"""Reads one record through the app, by its path, or None if it isn't there."""


@dataclass(frozen=True)
class Tool:
    name: str
    method: str
    route: str
    """The path after /api's own prefix is included, with {id} or {key} where the record goes."""
    does: str
    """A few words for a step, such as "Reading the deals"."""
    noun: str = ""
    """What the record is called, for a change's words."""
    button: str | None = None
    """What the card's button says. None for a read."""
    body: Mapping[str, Any] | None = None
    """A body the tool always sends, so the model can't send anything else, such as archiving."""

    @property
    def changes(self) -> bool:
        return self.button is not None

    @property
    def place(self) -> str | None:
        found = re.search(r"\{(\w+)\}", self.route)
        return found.group(1) if found else None

    def definition(self) -> dict[str, Any]:
        """The tool as the model is told of it."""
        properties: dict[str, Any] = {}
        if self.place == "id":
            properties["id"] = {"type": "integer", "description": f"The {self.noun or 'record'}'s id"}
        if self.place == "key":
            properties["key"] = {"type": "string", "description": "The account's key, such as cash"}
        if self.changes and self.body is None:
            properties["body"] = {"type": "object", "description": "The fields, as the API takes them"}
        if not self.changes:
            properties["query"] = {"type": "object", "description": "Filters, as the API's query takes them"}
        required = [name for name in ("id", "key") if name in properties]
        if self.changes and self.body is None:
            required.append("body")
        parameters = {"type": "object", "properties": properties, "required": required}
        return {"type": "function", "function": {"name": self.name, "description": self.does, "parameters": parameters}}


def _read(name: str, route: str, does: str) -> Tool:
    return Tool(name, "GET", route, does)


def _change(name: str, method: str, route: str, does: str, noun: str, button: str, **more: Any) -> Tool:
    return Tool(name, method, route, does, noun=noun, button=button, **more)


READS = [
    _read("get_dashboard", "/api/dashboard", "Reading the dashboard"),
    _read("search", "/api/search", "Searching"),
    _read("list_organizations", "/api/organizations", "Reading the organizations"),
    _read("get_organization", "/api/organizations/{id}", "Reading an organization"),
    _read("get_organization_timeline", "/api/organizations/{id}/timeline", "Reading an organization's timeline"),
    _read("list_contacts", "/api/contacts", "Reading the contacts"),
    _read("get_contact", "/api/contacts/{id}", "Reading a contact"),
    _read("get_contact_timeline", "/api/contacts/{id}/timeline", "Reading a contact's timeline"),
    _read("list_deals", "/api/deals", "Reading the deals"),
    _read("get_deal", "/api/deals/{id}", "Reading a deal"),
    _read("get_deal_timeline", "/api/deals/{id}/timeline", "Reading a deal's timeline"),
    _read("list_products", "/api/products", "Reading the products"),
    _read("get_product", "/api/products/{id}", "Reading a product"),
    _read("list_quotes", "/api/quotes", "Reading the quotes"),
    _read("get_quote", "/api/quotes/{id}", "Reading a quote"),
    _read("list_invoices", "/api/invoices", "Reading the invoices"),
    _read("get_invoice", "/api/invoices/{id}", "Reading an invoice and its payments"),
    _read("get_invoices_money", "/api/invoices/money", "Reading what customers owe"),
    _read("list_bills", "/api/bills", "Reading the bills"),
    _read("get_bill", "/api/bills/{id}", "Reading a bill"),
    _read("get_bills_summary", "/api/bills/dashboard", "Reading what the business owes"),
    _read("get_cash_flow", "/api/cash-flow", "Reading the cash flow"),
    _read("get_cash_flow_expected", "/api/cash-flow/expected", "Reading a month's expected cash"),
    _read("get_aged_customers", "/api/aged-balances/customers", "Reading what customers owe, by age"),
    _read("get_aged_suppliers", "/api/aged-balances/suppliers", "Reading what the business owes, by age"),
    _read("get_balances", "/api/books/balances", "Reading the books' balances"),
    _read("get_books_months", "/api/books/months", "Reading the books' monthly totals"),
    _read("list_entries", "/api/books/entries", "Reading the journal"),
    _read("get_ledger", "/api/books/accounts/{key}/ledger", "Reading an account's ledger"),
    _read("get_profit_and_loss", "/api/books/profit-and-loss", "Reading profit and loss"),
    _read("get_profit_and_loss_entries", "/api/books/profit-and-loss/entries", "Reading the entries behind a figure"),
    _read("get_settings", "/api/settings", "Reading the company settings"),
]

CHANGES = [
    _change(
        "add_organization", "POST", "/api/organizations", "Adding an organization", "organization", "Add organization"
    ),
    _change("add_contact", "POST", "/api/contacts", "Adding a contact", "contact", "Add contact"),
    _change("add_deal", "POST", "/api/deals", "Adding a deal", "deal", "Add deal"),
    _change(
        "update_organization",
        "PATCH",
        "/api/organizations/{id}",
        "Changing an organization",
        "organization",
        "Save changes",
    ),
    _change("update_contact", "PATCH", "/api/contacts/{id}", "Changing a contact", "contact", "Save changes"),
    _change("update_deal", "PATCH", "/api/deals/{id}", "Changing a deal", "deal", "Save changes"),
    _change("update_activity", "PATCH", "/api/activities/{id}", "Changing an activity", "activity", "Save changes"),
    _change("update_product", "PATCH", "/api/products/{id}", "Changing a product", "product", "Save changes"),
    _change("update_quote", "PATCH", "/api/quotes/{id}", "Changing a draft quote", "quote", "Save changes"),
    _change("update_invoice", "PATCH", "/api/invoices/{id}", "Changing a draft invoice", "invoice", "Save changes"),
    _change("move_deal", "POST", "/api/deals/{id}/move", "Moving a deal", "deal", "Move deal"),
    _change("add_activity", "POST", "/api/activities", "Adding an activity", "activity", "Add activity"),
    _change("add_product", "POST", "/api/products", "Adding a product", "product", "Add product"),
    _change(
        "archive_product",
        "PATCH",
        "/api/products/{id}",
        "Archiving a product",
        "product",
        "Archive product",
        body={"active": False},
    ),
    _change(
        "restore_product",
        "PATCH",
        "/api/products/{id}",
        "Restoring a product",
        "product",
        "Restore product",
        body={"active": True},
    ),
    _change("add_draft_quote", "POST", "/api/quotes", "Starting a draft quote", "quote", "Add draft quote"),
    _change("add_draft_invoice", "POST", "/api/invoices", "Starting a draft invoice", "invoice", "Add draft invoice"),
]

TOOLS: Mapping[str, Tool] = {tool.name: tool for tool in [*READS, *CHANGES]}


def definitions() -> list[dict[str, Any]]:
    return [tool.definition() for tool in TOOLS.values()]


class BadArguments(ValueError):
    """The call's arguments aren't ones the tool takes. The words are for the model."""


def request_for(tool: Tool, arguments: Mapping[str, Any]) -> tuple[str, Mapping[str, Any] | None]:
    """The path, query included, and the body, for a call to this tool."""
    path = _filled(tool, arguments)
    if tool.changes:
        return path, _body(tool, arguments)
    query = arguments.get("query") or {}
    if not isinstance(query, dict) or not all(_plain(value) for value in query.values()):
        raise BadArguments("query must be an object of plain values")
    return (f"{path}?{urlencode(query)}" if query else path), None


def _filled(tool: Tool, arguments: Mapping[str, Any]) -> str:
    if tool.place == "id":
        record = arguments.get("id")
        if not isinstance(record, int) or isinstance(record, bool) or not 1 <= record <= MAX_ID:
            raise BadArguments("id must be a whole number from 1")
        return tool.route.replace("{id}", str(record))
    if tool.place == "key":
        key = arguments.get("key")
        if not isinstance(key, str) or not re.fullmatch(r"[a-z_]{1,40}", key):
            raise BadArguments("key must be an account's key, such as cash")
        return tool.route.replace("{key}", quote(key))
    return tool.route


def _body(tool: Tool, arguments: Mapping[str, Any]) -> Mapping[str, Any]:
    if tool.body is not None:
        return tool.body
    body = arguments.get("body")
    if not isinstance(body, dict):
        raise BadArguments("body must be an object of fields")
    if tool.name == "update_product" and "active" in body:
        raise BadArguments("use archive_product or restore_product to change whether a product is active")
    return body


def _plain(value: Any) -> bool:
    return isinstance(value, str | int | float | bool)


# The words for a change's card, made from the call itself (Z13)

STAGES = {"new": "New", "qualified": "Qualified", "proposal": "Proposal", "negotiation": "Negotiation"}


def stage_name(stage: Any) -> str:
    return STAGES.get(str(stage), str(stage).capitalize())


def _money(cents: int) -> str:
    return f"${cents / 100:,.2f}"


def _value(field: str, value: Any) -> str:
    if value is None:
        return "none"
    if field.endswith("_cents") and isinstance(value, int):
        return _money(value)
    if field == "value" and isinstance(value, int):
        return f"${value:,}"
    if field == "stage":
        return stage_name(value)
    return str(value)


def _details(body: Mapping[str, Any]) -> list[dict[str, str]]:
    return [{"label": field.replace("_", " "), "value": _value(field, value)} for field, value in body.items()]


async def _name_of(lookup: Lookup, route: str, record: Any) -> str:
    found = await lookup(route.replace("{id}", str(record))) if isinstance(record, int) else None
    if found is None:
        return f"#{record}"
    return str(found.get("name") or found.get("number") or f"#{record}")


async def describe(tool: Tool, arguments: Mapping[str, Any], lookup: Lookup) -> tuple[str, list[dict[str, str]]]:
    """What the change would do in plain words, and its values, with names looked up through the app."""
    body = request_for(tool, arguments)[1] or {}
    if tool.name == "move_deal":
        return await _describe_move(tool, arguments, body, lookup)
    if tool.place == "id":
        name = await _name_of(lookup, tool.route, arguments.get("id"))
        verb = {"archive_product": "Archive", "restore_product": "Restore"}.get(tool.name, "Change")
        details = [] if tool.body is not None else _details(body)
        return f"{verb} {tool.noun} {name}", details
    return _describe_add(tool, body), _details(body)


async def _describe_move(
    tool: Tool, arguments: Mapping[str, Any], body: Mapping[str, Any], lookup: Lookup
) -> tuple[str, list[dict[str, str]]]:
    deal_id = arguments.get("id")
    deal = await lookup(f"/api/deals/{deal_id}")
    name = str(deal["name"]) if deal else f"#{deal_id}"
    before = f" from {stage_name(deal['stage'])}" if deal and "stage" in deal else ""
    return f"Move {name}{before} to {stage_name(body.get('stage'))}", []


def _describe_add(tool: Tool, body: Mapping[str, Any]) -> str:
    label = body.get("name") or body.get("description") or body.get("type")
    return f"Add {tool.noun}" + (f" {label}" if label else "")
