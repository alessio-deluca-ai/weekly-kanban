import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

DATABASE_PATH = os.environ.get("DATABASE_PATH", "pm.db")
SEED_BOARD = Path(__file__).parent / "seed_board.json"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS boards (
    user_id INTEGER PRIMARY KEY REFERENCES users (id),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""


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
        connection.executescript(SCHEMA)


def ensure_user(username: str) -> None:
    """Add the user and their demo board, leaving any existing ones unchanged."""
    with connect() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO users (username) VALUES (?)", (username,)
        )
        connection.execute(
            "INSERT OR IGNORE INTO boards (user_id, data) "
            "SELECT id, ? FROM users WHERE username = ?",
            (SEED_BOARD.read_text(), username),
        )


def load_board(username: str) -> str:
    with connect() as connection:
        row = connection.execute(
            "SELECT data FROM boards JOIN users ON users.id = user_id "
            "WHERE username = ?",
            (username,),
        ).fetchone()
    return row[0]


def save_board(username: str, data: str, expected: str | None = None) -> bool:
    """Save the board. If expected is given, save only if the stored board still equals it.

    Returns whether the board was saved.
    """
    with connect() as connection:
        cursor = connection.execute(
            "UPDATE boards SET data = ?, updated_at = CURRENT_TIMESTAMP "
            "WHERE user_id = (SELECT id FROM users WHERE username = ?) "
            "AND data = coalesce(?, data)",
            (data, username, expected),
        )
    return cursor.rowcount == 1
