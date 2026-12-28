import json
import sqlite3

import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import app
from conftest import BOARD, get_board, sign_in

SEED = json.loads(db.SEED_BOARD.read_text())


def names(client):
    return [board["name"] for board in client.get("/api/boards").json()]


def create(client, name):
    response = client.post("/api/boards", json={"name": name})
    assert response.status_code == 201
    return response.json()


def test_new_user_has_the_demo_board(client):
    assert client.get("/api/boards").json() == [{"id": 1, "name": "My board"}]
    assert client.get(BOARD).json() == {"id": 1, "name": "My board", "board": SEED}


def test_created_board_has_the_columns_and_no_cards(client):
    created = create(client, "  Launch  ")
    assert created["name"] == "Launch"
    assert names(client) == ["My board", "Launch"]

    board = get_board(client, f"/api/boards/{created['id']}")
    assert board["cards"] == {}
    assert board["columns"] == [
        column | {"cardIds": []} for column in SEED["columns"]
    ]


@pytest.mark.parametrize("name", ["", "   ", "x" * 101, None])
def test_bad_board_name_is_rejected(client, name):
    assert client.post("/api/boards", json={"name": name}).status_code == 422
    assert names(client) == ["My board"]


def test_rename_changes_only_that_name(client):
    second = f"/api/boards/{create(client, 'Second')['id']}"
    assert client.patch(second, json={"name": "  Renamed "}).status_code == 204
    assert names(client) == ["My board", "Renamed"]
    assert client.get(second).json()["name"] == "Renamed"
    assert get_board(client) == SEED


@pytest.mark.parametrize("name", ["", "   ", "x" * 101, None])
def test_bad_new_name_is_rejected(client, name):
    assert client.patch(BOARD, json={"name": name}).status_code == 422
    assert names(client) == ["My board"]


def test_cards_belong_to_one_board(client):
    second = f"/api/boards/{create(client, 'Second')['id']}"
    board = get_board(client, second)
    # The same card id on two boards is two separate cards.
    board["cards"]["card-1"] = {"id": "card-1", "title": "Mine", "details": ""}
    board["columns"][0]["cardIds"] = ["card-1"]
    assert client.put(second, json=board).status_code == 204

    assert get_board(client, second) == board
    assert get_board(client) == SEED


def test_delete_removes_only_that_board(client):
    second = f"/api/boards/{create(client, 'Second')['id']}"
    assert client.delete(second).status_code == 204

    assert names(client) == ["My board"]
    assert get_board(client) == SEED
    assert client.get(second).status_code == 404
    assert client.put(second, json=SEED).status_code == 404
    assert client.patch(second, json={"name": "A"}).status_code == 404
    assert client.delete(second).status_code == 404


def test_id_too_big_for_the_database_is_not_found(client):
    url = f"/api/boards/{2**63}"
    assert client.get(url).status_code == 404
    assert client.put(url, json=SEED).status_code == 404
    assert client.patch(url, json={"name": "A"}).status_code == 404
    assert client.delete(url).status_code == 404
    assert client.post(f"{url}/chat", json={"question": "Hi", "today": "2026-12-28"}).status_code == 404


def test_deleted_id_is_not_reused(client):
    first = create(client, "First")["id"]
    client.delete(f"/api/boards/{first}")
    assert create(client, "Second")["id"] != first


def test_deleting_every_board_survives_a_restart(client):
    client.delete(BOARD)
    with TestClient(app) as restarted:
        sign_in(restarted)
        assert restarted.get("/api/boards").json() == []


def test_routes_require_a_session():
    with TestClient(app) as client:
        assert client.get("/api/boards").status_code == 401
        assert client.post("/api/boards", json={"name": "A"}).status_code == 401
        assert client.patch(BOARD, json={"name": "A"}).status_code == 401
        assert client.delete(BOARD).status_code == 401
        sign_in(client)
        assert names(client) == ["My board"]


def test_board_from_the_first_schema_is_kept(database):
    saved = json.dumps(SEED).replace("Backlog", "Ideas")
    connection = sqlite3.connect(database)
    connection.executescript("""
        CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE);
        CREATE TABLE boards (
            user_id INTEGER PRIMARY KEY REFERENCES users (id),
            data TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO users (username) VALUES ('user');
    """)
    connection.execute(
        "INSERT INTO boards VALUES (1, ?, '2026-01-02 03:04:05')", (saved,)
    )
    connection.commit()

    # Starting twice checks that the move happens only once.
    for _ in range(2):
        with TestClient(app) as client:
            sign_in(client)
            assert names(client) == ["My board"]
            assert get_board(client) == json.loads(saved)
    assert connection.execute("SELECT updated_at FROM boards").fetchall() == [
        ("2026-01-02 03:04:05",)
    ]
    assert connection.execute(
        "SELECT name FROM sqlite_master WHERE name = 'single_boards'"
    ).fetchall() == []
    connection.close()
