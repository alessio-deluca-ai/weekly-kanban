import copy
import json

import httpx2
import pytest
from fastapi.testclient import TestClient

from app import db
from app.board import Board
from app.chat import to_ai_board
from app.main import app
from conftest import BOARD, completion, get_board

UNDO = f"{BOARD}/undo"
SEED = json.loads(db.SEED_BOARD.read_text())


@pytest.fixture
def before(client):
    board = copy.deepcopy(SEED)
    board["cards"]["card-1"]["dueDate"] = "2027-01-15"
    board["cards"]["card-3"]["dueDate"] = "2027-02-01"
    assert client.put(BOARD, json=board).status_code == 204
    return board


@pytest.fixture
def change(client, claude, before):
    """The AI changes a title, details, a column, the order, dates, and adds a card."""
    ai_board = to_ai_board(Board(**before)).model_dump(mode="json")
    backlog, discovery, _, _, done = ai_board["columns"]
    backlog["title"] = "Ideas"
    backlog["cards"][0] |= {"title": "Edited", "details": "New", "dueDate": None}
    backlog["cards"].reverse()
    done["cards"].insert(0, discovery["cards"].pop() | {"dueDate": "2028-01-01"})
    done["cards"].append({"id": None, "title": "Added", "details": "", "dueDate": None})
    text = json.dumps(
        {"reply": "Done.", "board": ai_board, "dateChanges": ["card-1", "card-3"]}
    )
    claude(lambda request: httpx2.Response(200, json=completion(text)))
    question = {"question": "Change it all", "today": "2026-12-28"}
    answer = client.post(f"{BOARD}/chat", json=question).json()
    assert get_board(client) == answer["board"] != before
    return {"board": answer["board"], "previous": answer["previous"]}


def test_undo_restores_everything(client, before, change):
    assert change["previous"] == before
    assert client.post(UNDO, json=change).status_code == 204
    assert get_board(client) == before


def test_undo_does_not_lose_a_later_change(client, change):
    later = copy.deepcopy(change["board"])
    later["cards"]["card-2"]["title"] = "By hand, in another tab"
    client.put(BOARD, json=later)
    assert client.post(UNDO, json=change).status_code == 409
    assert get_board(client) == later


def test_undo_works_once(client, before, change):
    client.post(UNDO, json=change)
    assert client.post(UNDO, json=change).status_code == 409
    assert get_board(client) == before


def test_undo_goes_back_to_the_board_the_ai_changed(client, claude, before):
    """Not to the one on a page that missed a change from another tab."""
    ai_board = to_ai_board(Board(**before)).model_dump(mode="json")
    ai_board["columns"][0]["title"] = "Ideas"
    text = json.dumps({"reply": "Done.", "board": ai_board, "dateChanges": []})
    claude(lambda request: httpx2.Response(200, json=completion(text)))
    body = {"question": "Rename Backlog", "today": "2026-12-28"}
    assert client.post(f"{BOARD}/chat", json=body).json()["previous"] == before


def test_an_answer_that_changes_nothing_is_not_a_change(client, claude, before):
    ai_board = to_ai_board(Board(**before)).model_dump(mode="json")
    text = json.dumps({"reply": "Same.", "board": ai_board, "dateChanges": []})
    claude(lambda request: httpx2.Response(200, json=completion(text)))
    body = {"question": "Hi", "today": "2026-12-28"}
    assert client.post(f"{BOARD}/chat", json=body).json() == {
        "reply": "Same.",
        "board": None,
        "previous": None,
        "calendarProblem": None,
    }


def test_undo_cannot_save_a_linear_task(client, change):
    change["previous"]["cards"]["TST-1"] = {"id": "TST-1", "title": "A", "details": ""}
    change["previous"]["columns"][0]["cardIds"].append("TST-1")
    assert client.post(UNDO, json=change).status_code == 422
    assert get_board(client) == change["board"]


def test_undo_requires_a_session_and_an_own_board(client, change):
    assert client.post("/api/boards/999/undo", json=change).status_code == 404
    with TestClient(app) as anonymous:
        assert anonymous.post(UNDO, json=change).status_code == 401
