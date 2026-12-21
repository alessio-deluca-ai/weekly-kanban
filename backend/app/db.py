import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

DATABASE_PATH = os.environ.get("DATABASE_PATH", "pm.db")
SEED_BOARD = Path(__file__).parent / "seed_board.json"

CREATE_USERS = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
)
"""

# AUTOINCREMENT never reuses the id of a deleted board, so a page still open on a
# deleted board cannot save over a newer one.
CREATE_BOARDS = """
CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users (id),
    name TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)
"""

FIRST_BOARD_NAME = "My board"


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    connection = sqlite3.connect(DATABASE_PATH)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        with connection:
            yield connection
    finally:
        connection.close()


def create_tables() -> None:
    with connect() as connection:
        connection.execute("BEGIN")
        connection.execute(CREATE_USERS)
        columns = [row[1] for row in connection.execute("PRAGMA table_info(boards)")]
        if columns and "id" not in columns:
            keep_single_boards(connection)
        connection.execute(CREATE_BOARDS)


def keep_single_boards(connection: sqlite3.Connection) -> None:
    """Move boards from the first schema, which allowed only one per user."""
    connection.execute("ALTER TABLE boards RENAME TO single_boards")
    connection.execute(CREATE_BOARDS)
    connection.execute(
        "INSERT INTO boards (user_id, name, data, updated_at) "
        "SELECT user_id, ?, data, updated_at FROM single_boards ORDER BY user_id",
        (FIRST_BOARD_NAME,),
    )
    connection.execute("DROP TABLE single_boards")


def ensure_user(username: str) -> None:
    """Add the user with the demo board. An existing user is left unchanged."""
    with connect() as connection:
        added = connection.execute(
            "INSERT OR IGNORE INTO users (username) VALUES (?)", (username,)
        )
        if added.rowcount == 1:
            insert_board(connection, username, FIRST_BOARD_NAME, SEED_BOARD.read_text())


def insert_board(
    connection: sqlite3.Connection, username: str, name: str, data: str
) -> int:
    cursor = connection.execute(
        "INSERT INTO boards (user_id, name, data) "
        "SELECT id, ?, ? FROM users WHERE username = ?",
        (name, data, username),
    )
    return cursor.lastrowid


def list_boards(username: str) -> list[tuple[int, str]]:
    """The id and name of each of the user's boards, oldest first."""
    with connect() as connection:
        return connection.execute(
            "SELECT boards.id, name FROM boards JOIN users ON users.id = user_id "
            "WHERE username = ? ORDER BY boards.id",
            (username,),
        ).fetchall()


def create_board(username: str, name: str, data: str) -> int:
    with connect() as connection:
        return insert_board(connection, username, name, data)


def load_board(username: str, board_id: int) -> tuple[str, str] | None:
    """The board's name and data, or None if the user has no such board."""
    with connect() as connection:
        return connection.execute(
            "SELECT name, data FROM boards JOIN users ON users.id = user_id "
            "WHERE username = ? AND boards.id = ?",
            (username, board_id),
        ).fetchone()


def save_board(
    username: str, board_id: int, data: str, expected: str | None = None
) -> bool:
    """Save the board. If expected is given, save only if the stored board still equals it.

    Returns whether the board was saved.
    """
    with connect() as connection:
        cursor = connection.execute(
            "UPDATE boards SET data = ?, updated_at = CURRENT_TIMESTAMP "
            "WHERE id = ? AND user_id = (SELECT id FROM users WHERE username = ?) "
            "AND data = coalesce(?, data)",
            (data, board_id, username, expected),
        )
    return cursor.rowcount == 1


def rename_board(username: str, board_id: int, name: str) -> bool:
    """Returns whether the user had such a board."""
    with connect() as connection:
        cursor = connection.execute(
            "UPDATE boards SET name = ? "
            "WHERE id = ? AND user_id = (SELECT id FROM users WHERE username = ?)",
            (name, board_id, username),
        )
    return cursor.rowcount == 1


def delete_board(username: str, board_id: int) -> bool:
    """Delete the board and its cards. Returns whether the user had such a board."""
    with connect() as connection:
        cursor = connection.execute(
            "DELETE FROM boards "
            "WHERE id = ? AND user_id = (SELECT id FROM users WHERE username = ?)",
            (board_id, username),
        )
    return cursor.rowcount == 1
