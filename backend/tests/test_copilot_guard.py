"""What the Copilot may do is decided by values alone, never by the model (Z16 to Z20)."""

import re
from pathlib import Path
from typing import Any

import pytest
from accountable.copilot import guard, tools
from accountable.copilot.guard import Approval, Call
from fastapi.routing import APIRoute

READS = [tool for tool in tools.TOOLS.values() if not tool.changes]
CHANGES = [tool for tool in tools.TOOLS.values() if tool.changes]


def decide(name: str, *, calls: int = 0, changes: int = 0, approval: Approval | None = None):
    return guard.decide(
        Call("call_1", name, {"id": 1}), earlier_calls=calls, earlier_changes=changes, approval=approval
    )


@pytest.mark.parametrize("tool", READS, ids=lambda tool: tool.name)
def test_every_read_in_the_list_runs_without_asking(tool):
    assert decide(tool.name) == guard.Run(tool)


@pytest.mark.parametrize("tool", CHANGES, ids=lambda tool: tool.name)
def test_every_change_in_the_list_waits_for_the_teammate(tool):
    assert decide(tool.name) == guard.Ask(tool)


@pytest.mark.parametrize("name", ["", "GET", "get_dashboard ", "http_request", "run_sql", "list_users", "get_me"])
def test_a_tool_outside_the_list_is_refused(name):
    assert isinstance(decide(name), guard.Refuse)


class TestApproval:
    def approved(
        self, *, call_id: str = "call_1", approved: bool = True, call: dict[str, Any] | None = None
    ) -> Approval:
        return Approval(call_id, approved, call or {"name": "move_deal", "arguments": {"id": 1}})

    def test_an_approval_of_that_call_lets_it_run(self):
        assert decide("move_deal", approval=self.approved()) == guard.Run(tools.TOOLS["move_deal"])

    def test_no_approval_means_no_change(self):
        assert isinstance(decide("move_deal", approval=None), guard.Ask)

    def test_an_approval_that_says_no_cancels_it(self):
        assert isinstance(decide("move_deal", approval=self.approved(approved=False)), guard.Cancelled)

    def test_an_approval_for_another_call_id_asks_again(self):
        assert isinstance(decide("move_deal", approval=self.approved(call_id="call_2")), guard.Ask)

    def test_the_call_shown_has_to_be_the_call_made(self):
        shown = {"name": "move_deal", "arguments": {"id": 1}}
        assert decide("move_deal", approval=self.approved(call=shown)) == guard.Run(tools.TOOLS["move_deal"])
        for changed in (
            {"name": "update_deal", "arguments": {"id": 1}},
            {"name": "move_deal", "arguments": {"id": 2}},
        ):
            assert guard.Refuse(guard.ALTERED) == decide("move_deal", approval=self.approved(call=changed))

    def test_an_approval_never_lets_a_tool_outside_the_list_run(self):
        assert isinstance(decide("delete_deal", approval=self.approved()), guard.Refuse)


class TestLimits:
    def test_the_twelfth_call_runs_and_the_thirteenth_stops(self):
        assert decide("get_dashboard", calls=11) == guard.Run(tools.TOOLS["get_dashboard"])
        assert isinstance(decide("get_dashboard", calls=12), guard.Limit)

    def test_the_fifth_change_is_asked_and_the_sixth_stops(self):
        assert isinstance(decide("move_deal", changes=4), guard.Ask)
        assert isinstance(decide("move_deal", changes=5), guard.Limit)

    def test_the_changes_limit_leaves_reads_alone(self):
        assert isinstance(decide("get_dashboard", changes=5), guard.Run)


@pytest.mark.parametrize(
    ("name", "words"),
    [
        ("record_payment", "never records or deletes a payment"),
        ("delete_payment", "never records or deletes a payment"),
        ("issue_invoice", "never issues or voids an invoice"),
        ("void_invoice", "never issues or voids an invoice"),
        ("mark_bill_paid", "never marks a bill paid or unpaid"),
        ("mark_bill_unpaid", "never marks a bill paid or unpaid"),
        ("delete_deal", "never deletes a record"),
        ("delete_organization", "never deletes a record"),
        ("delete_contact", "never deletes a record"),
        ("delete_activity", "never deletes a record"),
        ("delete_invoice", "never deletes a record"),
        ("move_all_deals", "one record at a time"),
        ("bulk_update_deals", "one record at a time"),
        ("add_bill", "can't add or edit a bill"),
        ("update_bill", "can't add or edit a bill"),
        ("send_quote", "can't send, accept or decline a quote"),
        ("accept_quote", "can't send, accept or decline a quote"),
        ("decline_quote", "can't send, accept or decline a quote"),
        ("update_settings", "can't change the company settings"),
        ("something_else", "isn't something the Copilot can do"),
    ],
)
def test_each_refusal_gives_its_reason(name, words):
    refused = decide(name)
    assert isinstance(refused, guard.Refuse)
    assert words in refused.words


@pytest.mark.parametrize(
    "name",
    ["record_payment", "issue_invoice", "mark_bill_paid", "delete_deal", "add_bill", "send_quote", "update_settings"],
)
def test_a_refusal_says_where_to_do_it_by_hand(name):
    assert re.search(r"page|Bills|Company settings|one record at a time", guard.refusal_for(name))


class TestTheListNamesNothingTheCopilotNeverDoes:
    def test_no_tool_deletes_or_pays_or_issues_or_voids(self):
        for tool in tools.TOOLS.values():
            assert tool.method in ("GET", "POST", "PATCH"), tool.name
            assert not re.search(r"payment|/issue|/void|/send|/accept|/decline|/copy|/pdf|/logo", tool.route), tool.name

    def test_no_change_touches_a_bill_or_the_settings(self):
        for tool in CHANGES:
            assert not re.search(r"/bills|/settings|/cash|/books|/aged", tool.route), tool.name

    def test_the_only_changes_through_post_are_adds_and_a_move(self):
        posts = {tool.route for tool in CHANGES if tool.method == "POST"}
        assert posts == {
            "/api/organizations",
            "/api/contacts",
            "/api/deals",
            "/api/deals/{id}/move",
            "/api/activities",
            "/api/products",
            "/api/quotes",
            "/api/invoices",
        }

    def test_every_tool_is_a_route_the_app_has(self):
        routes = self._routes_of_the_areas()
        for tool in tools.TOOLS.values():
            assert (tool.method, tool.route) in routes or any(
                method == tool.method and re.fullmatch(self._pattern(path), tool.route) for method, path in routes
            ), tool.name

    @staticmethod
    def _routes_of_the_areas() -> set[tuple[str, str]]:
        from accountable.main import AREAS

        found = {
            (method, "/api" + route.path)
            for area in AREAS
            for router in area.routers
            for route in router.routes
            if isinstance(route, APIRoute)
            for method in route.methods or ()
        }
        return found | {("GET", "/api/search")}

    @staticmethod
    def _pattern(path: str) -> str:
        return re.sub(r"\\\{\w+\\\}", r"\\{\\w+\\}", re.escape(path))

    def test_the_copilot_package_imports_no_table_no_database_and_no_other_area(self):
        package = Path(guard.__file__).parent
        for source in package.glob("*.py"):
            text = source.read_text()
            assert not re.search(r"accountable\.(db|\w+\.tables)\b|from accountable import [^\n]*\bdb\b", text), source
            assert not re.search(
                r"accountable\.(crm|products|quotes|invoices|bills|books|cashflow|aging|company)\b", text
            ), source
