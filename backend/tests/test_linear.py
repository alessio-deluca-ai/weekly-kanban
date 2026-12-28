import json
import re
from functools import partial
from pathlib import Path

import httpx2
import pytest
from fastapi.testclient import TestClient

from app import ai, linear
from app.main import app

ROOT = Path(__file__).parents[2]
KEY = "lin_api_invented_key"


@pytest.fixture
def fake_linear(monkeypatch):
    """Answer Linear requests with a handler instead of the network."""
    monkeypatch.setenv("LINEAR_API_KEY", KEY)
    real_client = httpx2.Client

    def use(handler):
        requests = []

        def record(request):
            requests.append(request)
            return handler(request)

        fake = partial(real_client, transport=httpx2.MockTransport(record))
        monkeypatch.setattr(linear.httpx2, "Client", fake)
        return requests

    return use


def issue(number, status="Todo", type="unstarted", position=1.0, **fields):
    return {
        "identifier": f"TST-{number}",
        "title": f"Invented {number}",
        "url": f"https://linear.app/test/issue/TST-{number}",
        "priority": 0,
        "priorityLabel": "No priority",
        "dueDate": None,
        "state": {"name": status, "type": type, "position": position},
        **fields,
    }


def answer(issues, cursor=None, statuses=()):
    page = {"hasNextPage": cursor is not None, "endCursor": cursor}
    data = {
        "viewer": {"assignedIssues": {"nodes": issues, "pageInfo": page}},
        "workflowStates": {"nodes": list(statuses)},
    }
    return httpx2.Response(200, json={"data": data})


def error(status, code):
    errors = [{"message": f"Failed for {KEY}", "extensions": {"code": code}}]
    return httpx2.Response(status, json={"errors": errors})


def read(client):
    response = client.get("/api/linear")
    assert response.status_code == 200
    return response.json()


def shape(board):
    """Each column's title with the IDs in it."""
    return [
        (column["title"], [task["identifier"] for task in column["tasks"]])
        for column in board["columns"]
    ]


def test_needs_a_session():
    with TestClient(app) as anonymous:
        assert anonymous.get("/api/linear").status_code == 401


def test_columns_follow_linears_order(client, fake_linear):
    fake_linear(
        lambda request: answer(
            [
                issue(1, "In Review", "started", 3),
                issue(2, "In Progress", "started", 2),
                issue(3, "Todo", "unstarted", 9),
                issue(4, "Backlog", "backlog", 5),
                issue(5, "Icebox", "backlog", 4),
                issue(6, "Triage", "triage", 100),
            ]
        )
    )
    assert shape(read(client)) == [
        ("Triage", ["TST-6"]),
        ("Icebox", ["TST-5"]),
        ("Backlog", ["TST-4"]),
        ("Todo", ["TST-3"]),
        ("In Progress", ["TST-2"]),
        ("In Review", ["TST-1"]),
    ]


def test_three_columns_show_even_when_empty(client, fake_linear):
    fake_linear(lambda request: answer([]))
    assert shape(read(client)) == [("Backlog", []), ("Todo", []), ("In Progress", [])]


def test_an_empty_column_keeps_its_own_place(client, fake_linear):
    statuses = [
        {"name": "Backlog", "type": "backlog", "position": 5},
        {"name": "In Progress", "type": "started", "position": 2},
    ]
    issues = [issue(1, "Icebox", "backlog", 4), issue(2, "Design", "started", 1)]
    fake_linear(lambda request: answer(issues, statuses=statuses))
    assert [title for title, _ in shape(read(client))] == [
        "Icebox",
        "Backlog",
        "Todo",
        "Design",
        "In Progress",
    ]


def test_teams_share_a_column_with_the_same_name(client, fake_linear):
    issues = [issue(1, "Todo", position=1), issue(2, "todo", position=7)]
    fake_linear(lambda request: answer(issues))
    assert ("Todo", ["TST-1", "TST-2"]) in shape(read(client))


def test_most_urgent_tasks_come_first(client, fake_linear):
    issues = [
        issue(1, priority=0),
        issue(2, priority=4),
        issue(3, priority=1),
        issue(4, priority=2),
        issue(5, priority=2, dueDate="2026-12-30"),
        issue(6, priority=2, dueDate="2026-12-29"),
    ]
    fake_linear(lambda request: answer(issues))
    todo = dict(shape(read(client)))["Todo"]
    assert todo == ["TST-3", "TST-6", "TST-5", "TST-4", "TST-2", "TST-1"]


def test_a_task_has_only_the_fields_shown(client, fake_linear):
    fields = {"priority": 2, "priorityLabel": "High", "dueDate": "2026-12-28"}
    fake_linear(lambda request: answer([issue(1, **fields)]))
    board = read(client)
    assert board["demo"] is False
    assert board["columns"][1]["tasks"] == [
        {
            "identifier": "TST-1",
            "title": "Invented 1",
            "url": "https://linear.app/test/issue/TST-1",
            **fields,
        }
    ]


def test_reads_every_page(client, fake_linear):
    pages = {
        None: answer([issue(n) for n in range(1, 251)], cursor="a"),
        "a": answer([issue(n) for n in range(250, 500)], cursor="b"),
        "b": answer([issue(500)]),
    }

    def handler(request):
        return pages[json.loads(request.content)["variables"]["after"]]

    requests = fake_linear(handler)
    todo = dict(shape(read(client)))["Todo"]
    assert len(todo) == len(set(todo)) == 500
    assert len(requests) == 3


def test_asks_for_open_tasks_with_the_plain_key(client, fake_linear):
    requests = fake_linear(lambda request: answer([]))
    read(client)
    (request,) = requests
    assert str(request.url) == "https://api.linear.app/graphql"
    assert request.headers["Authorization"] == KEY
    body = json.loads(request.content)
    assert body["variables"]["closed"] == ["completed", "canceled", "duplicate"]
    assert "viewer" in body["query"] and "assignedIssues" in body["query"]


def test_only_read_queries_are_sent(client, fake_linear):
    pages = iter([answer([issue(1)], cursor="a"), answer([issue(2)])])
    requests = fake_linear(lambda request: next(pages))
    read(client)
    for request in requests:
        assert json.loads(request.content)["query"].split()[0] == "query"


def test_the_code_has_no_linear_mutation():
    sources = [
        *(ROOT / "backend" / "app").rglob("*.py"),
        *(ROOT / "frontend" / "src").rglob("*.ts*"),
    ]
    assert ROOT / "backend" / "app" / "linear.py" in sources
    for source in sources:
        text = source.read_text()
        assert not re.search("mutation", text, re.IGNORECASE), source
        # One file talks to Linear, so the check above cannot be missed elsewhere.
        assert source.name == "linear.py" or "api.linear.app" not in text, source


def time_out(request):
    raise httpx2.ReadTimeout(f"Slow {KEY}", request=request)


def no_connection(request):
    raise httpx2.ConnectError(f"Down {KEY}", request=request)


BAD_URL = [issue(1, url="javascript:alert(1)")]


@pytest.mark.parametrize(
    ("handler", "message"),
    [
        (lambda request: error(401, "AUTHENTICATION_ERROR"), linear.WRONG_KEY),
        (lambda request: error(400, "AUTHENTICATION_ERROR"), linear.WRONG_KEY),
        (lambda request: error(429, "RATELIMITED"), linear.TOO_MANY),
        (lambda request: error(400, "RATELIMITED"), linear.TOO_MANY),
        (lambda request: httpx2.Response(429), linear.TOO_MANY),
        (time_out, linear.NO_ANSWER),
        (no_connection, linear.NO_ANSWER),
        (lambda request: httpx2.Response(503, text="Down"), linear.NO_ANSWER),
        (lambda request: error(200, "OTHER"), linear.UNREADABLE),
        (lambda request: httpx2.Response(200, text="<html>"), linear.UNREADABLE),
        (lambda request: httpx2.Response(200, json=[]), linear.UNREADABLE),
        (lambda request: answer(BAD_URL), linear.UNREADABLE),
        (lambda request: answer([issue(1)], cursor="same"), linear.UNREADABLE),
    ],
)
def test_clear_errors_without_the_key(
    client, fake_linear, caplog, capfd, handler, message
):
    caplog.set_level(0)
    fake_linear(handler)
    response = client.get("/api/linear")
    # Not 401, which would sign the user out.
    assert response.status_code == 502
    assert response.json() == {"detail": message}
    assert KEY not in caplog.text + "".join(capfd.readouterr())
    # The rest of the app keeps working.
    assert client.get("/api/boards").status_code == 200


@pytest.mark.parametrize("value", [None, "", "  "])
def test_no_key(client, fake_linear, monkeypatch, value):
    requests = fake_linear(lambda request: answer([]))
    monkeypatch.delenv("LINEAR_API_KEY")
    if value is not None:
        monkeypatch.setenv("LINEAR_API_KEY", value)
    response = client.get("/api/linear")
    assert response.json() == {"detail": linear.NO_KEY}
    assert client.get("/api/boards").status_code == 200
    assert requests == []


@pytest.mark.parametrize("value", ["lin_ké", "lin\nkey"])
def test_a_key_that_cannot_be_sent(client, fake_linear, monkeypatch, value):
    requests = fake_linear(lambda request: answer([]))
    monkeypatch.setenv("LINEAR_API_KEY", value)
    assert client.get("/api/linear").json() == {"detail": linear.WRONG_KEY}
    assert requests == []


def test_tasks_are_not_stored(client, fake_linear, database, tmp_path):
    fake_linear(lambda request: answer([issue(1, title="Never on disk")]))
    before = database.read_bytes()
    response = client.get("/api/linear")
    assert "Never on disk" in response.text
    assert response.headers["Cache-Control"] == "no-store"
    assert database.read_bytes() == before
    for file in tmp_path.rglob("*"):
        assert b"Never on disk" not in file.read_bytes()


def test_the_board_is_not_available_to_the_ai(client, fake_linear, monkeypatch):
    def fail(*args):
        raise AssertionError("The AI was asked")

    monkeypatch.setattr(ai, "ask", fail)
    fake_linear(lambda request: answer([issue(1)]))
    read(client)
    question = {"question": "What is next?", "history": []}
    assert client.post("/api/linear/chat", json=question).status_code in (404, 405)
    assert client.post("/api/boards/linear/chat", json=question).status_code == 422


@pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
def test_the_board_cannot_be_changed(client, method):
    assert getattr(client, method)("/api/linear").status_code == 405


def test_demo_mode_needs_no_key(client, fake_linear, monkeypatch):
    requests = fake_linear(lambda request: answer([]))
    monkeypatch.delenv("LINEAR_API_KEY")
    monkeypatch.setenv("LINEAR_DEMO", "1")
    board = read(client)
    assert board["demo"] is True
    assert [(title, len(tasks)) for title, tasks in shape(board)] == [
        ("Triage", 1),
        ("Backlog", 3),
        ("Todo", 4),
        ("In Progress", 2),
        ("In Review", 2),
    ]
    assert requests == []
