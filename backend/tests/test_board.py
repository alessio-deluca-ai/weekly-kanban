import copy
import json
import sqlite3

import pytest
from fastapi.testclient import TestClient

from app import db
from app.auth import User, current_user
from app.main import app
from conftest import BOARD, get_board, sign_in

SEED = json.loads(db.SEED_BOARD.read_text())


def test_missing_database_is_created_and_seeded(database):
    assert not database.exists()
    with TestClient(app) as client:
        assert database.exists()
        sign_in(client)
        assert get_board(client) == SEED
    assert len(SEED["columns"]) == 5
    assert len(SEED["cards"]) == 8


def changed_board():
    board = copy.deepcopy(SEED)
    backlog, discovery = board["columns"][:2]
    backlog["title"] = "Ideas é 日本"
    backlog["cardIds"].remove("card-1")
    discovery["cardIds"].insert(0, "card-1")
    board["cards"]["card-2"]["title"] = "Edited"
    board["cards"]["card-new"] = {"id": "card-new", "title": "New", "details": ""}
    discovery["cardIds"].append("card-new")
    board["columns"][4]["cardIds"].remove("card-8")
    del board["cards"]["card-8"]
    return board


def test_saved_board_is_read_back(client):
    board = changed_board()
    assert client.put(BOARD, json=board).status_code == 204
    assert get_board(client) == board


def test_existing_database_is_left_unchanged_on_startup(client):
    board = changed_board()
    client.put(BOARD, json=board)
    with TestClient(app) as restarted:
        sign_in(restarted)
        assert get_board(restarted) == board


def test_due_date_is_saved_changed_and_removed(client):
    board = copy.deepcopy(SEED)
    for due in ("2026-12-28", "2027-01-05"):
        board["cards"]["card-1"]["dueDate"] = due
        assert client.put(BOARD, json=board).status_code == 204
        assert get_board(client) == board
    board["cards"]["card-1"]["dueDate"] = None
    assert client.put(BOARD, json=board).status_code == 204
    assert get_board(client) == SEED


def test_bad_due_date_is_rejected(client):
    board = copy.deepcopy(SEED)
    board["cards"]["card-1"]["dueDate"] = "2026-02-30"
    assert client.put(BOARD, json=board).status_code == 422
    assert get_board(client) == SEED


def test_board_saved_before_due_dates_works_as_before(client, database):
    old = json.dumps(SEED).replace("Backlog", "Ideas")
    assert "dueDate" not in old
    with sqlite3.connect(database) as connection:
        connection.execute("UPDATE boards SET data = ?", (old,))

    board = json.loads(old)
    assert get_board(client) == board
    board["columns"][4]["cardIds"].append(board["columns"][0]["cardIds"].pop(0))
    board["cards"]["card-2"]["dueDate"] = "2026-12-28"
    assert client.put(BOARD, json=board).status_code == 204
    assert get_board(client) == board


def remove_column(board):
    column = board["columns"].pop()
    for card_id in column["cardIds"]:
        del board["cards"][card_id]


def add_column(board):
    board["columns"].append({"id": "col-extra", "title": "Extra", "cardIds": []})


def reorder_columns(board):
    board["columns"].reverse()


def change_column_id(board):
    board["columns"][0]["id"] = "col-other"


def list_unknown_card(board):
    board["columns"][0]["cardIds"].append("card-unknown")


def leave_card_unlisted(board):
    board["columns"][0]["cardIds"].remove("card-1")


def list_card_twice_in_one_column(board):
    board["columns"][0]["cardIds"].append("card-1")


def list_card_in_two_columns(board):
    board["columns"][1]["cardIds"].append("card-1")


def mismatch_card_key(board):
    board["cards"]["card-1"]["id"] = "card-other"


def drop_card_title(board):
    del board["cards"]["card-1"]["title"]


def blank_card_title(board):
    board["cards"]["card-1"]["title"] = " "


def blank_column_title(board):
    board["columns"][0]["title"] = ""


@pytest.mark.parametrize(
    "break_board",
    [
        remove_column,
        add_column,
        reorder_columns,
        change_column_id,
        list_unknown_card,
        leave_card_unlisted,
        list_card_twice_in_one_column,
        list_card_in_two_columns,
        mismatch_card_key,
        drop_card_title,
        blank_card_title,
        blank_column_title,
    ],
)
def test_invalid_board_is_rejected(client, break_board):
    board = copy.deepcopy(SEED)
    break_board(board)
    assert client.put(BOARD, json=board).status_code == 422
    assert get_board(client) == SEED


def test_board_requires_a_session():
    with TestClient(app) as client:
        assert client.get(BOARD).status_code == 401
        assert client.put(BOARD, json=changed_board()).status_code == 401
        sign_in(client)
        assert get_board(client) == SEED


def test_boards_are_separate_per_user(client):
    db.ensure_user("other")
    [(other_id, _)] = db.list_boards("other")
    other = f"/api/boards/{other_id}"
    board = changed_board()
    client.put(BOARD, json=board)

    assert client.get("/api/boards").json() == [{"id": 1, "name": "My board"}]
    assert client.get(other).status_code == 404
    assert client.put(other, json=board).status_code == 404
    assert client.patch(other, json={"name": "A"}).status_code == 404
    assert client.delete(other).status_code == 404

    app.dependency_overrides[current_user] = lambda: User(username="other")
    try:
        assert client.get("/api/boards").json() == [{"id": other_id, "name": "My board"}]
        assert get_board(client, other) == SEED
        assert client.get(BOARD).status_code == 404
    finally:
        app.dependency_overrides.clear()
    assert get_board(client) == board
