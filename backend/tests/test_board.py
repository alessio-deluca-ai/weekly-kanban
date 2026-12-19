import copy
import json

import pytest
from fastapi.testclient import TestClient

from app import db
from app.auth import User, current_user
from app.main import app

SEED = json.loads(db.SEED_BOARD.read_text())


@pytest.fixture(autouse=True)
def database(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setattr(db, "DATABASE_PATH", path)
    return path


def sign_in(client):
    client.post("/api/login", json={"username": "user", "password": "password"})


@pytest.fixture
def client():
    with TestClient(app) as client:
        sign_in(client)
        yield client


def test_missing_database_is_created_and_seeded(database):
    assert not database.exists()
    with TestClient(app) as client:
        assert database.exists()
        sign_in(client)
        assert client.get("/api/board").json() == SEED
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
    assert client.put("/api/board", json=board).status_code == 204
    assert client.get("/api/board").json() == board


def test_existing_database_is_left_unchanged_on_startup(client):
    board = changed_board()
    client.put("/api/board", json=board)
    with TestClient(app) as restarted:
        sign_in(restarted)
        assert restarted.get("/api/board").json() == board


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
    ],
)
def test_invalid_board_is_rejected(client, break_board):
    board = copy.deepcopy(SEED)
    break_board(board)
    assert client.put("/api/board", json=board).status_code == 422
    assert client.get("/api/board").json() == SEED


def test_board_requires_a_session():
    with TestClient(app) as client:
        assert client.get("/api/board").status_code == 401
        assert client.put("/api/board", json=changed_board()).status_code == 401
        sign_in(client)
        assert client.get("/api/board").json() == SEED


def test_boards_are_separate_per_user(client):
    db.ensure_user("other")
    board = changed_board()
    client.put("/api/board", json=board)

    app.dependency_overrides[current_user] = lambda: User(username="other")
    try:
        assert client.get("/api/board").json() == SEED
    finally:
        app.dependency_overrides.clear()
    assert client.get("/api/board").json() == board
