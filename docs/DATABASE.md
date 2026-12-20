# Database

Status: approved.

SQLite, accessed with Python's built-in `sqlite3` module. Each user has one board, stored as a single JSON document.

## Schema

```sql
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS boards (
    user_id INTEGER PRIMARY KEY REFERENCES users (id),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

- `boards.user_id` is the primary key, so a user cannot have two boards.
- `data` is the board JSON.
- `updated_at` is UTC, and is set again on every save.
- There is no password column. The MVP password is hardcoded in the backend. Real accounts would need a password hash column.

## Board JSON

The same shape as `BoardData` in `frontend/src/lib/kanban.ts`:

```json
{
  "columns": [
    { "id": "col-backlog", "title": "Backlog", "cardIds": ["card-1"] },
    { "id": "col-discovery", "title": "Discovery", "cardIds": [] },
    { "id": "col-progress", "title": "In Progress", "cardIds": [] },
    { "id": "col-review", "title": "Review", "cardIds": [] },
    { "id": "col-done", "title": "Done", "cardIds": [] }
  ],
  "cards": {
    "card-1": {
      "id": "card-1",
      "title": "Align roadmap themes",
      "details": "Draft quarterly themes."
    }
  }
}
```

The order of `columns` is the order on screen, and the order of `cardIds` is the order within a column.

SQLite does not check the JSON. The backend checks these rules before each save:

- The column IDs and their order match the stored board. Only titles can change.
- Every card in `cards` appears in exactly one column, exactly once.
- Every ID in `cardIds` exists in `cards`.
- Each key in `cards` matches that card's `id`.
- Card and column titles are not blank.

## Reading and saving

- Read: find the board by the signed-in username.
- Save: replace the whole `data` value and set `updated_at`. The last write wins, so with two tabs open, the later save overwrites the earlier one.
- AI changes: saved only if the board is unchanged since the AI was asked. Otherwise the stored board is kept and the user sees an error.

## Creation and seeding

At startup the backend:

1. Creates the database file and tables if they don't exist
2. Adds the user `user` if missing
3. Gives that user the demo board (five columns, eight cards) if they have no board

Existing data is never changed. The demo board is in `backend/app/seed_board.json`.

## Location

The file is `/data/pm.db` in the container, on a Docker volume named `pm-data`. It survives stopping, restarting and rebuilding the container. Tests use a temporary file instead.

To start over, stop the app and run `docker volume rm pm-data`. This permanently deletes the saved board.

## Why one JSON document

The app always loads and saves the whole board, and the AI reads and returns a whole board too. One document keeps both simple. The cost is that searching or reporting across cards in SQL would be harder, and the MVP needs neither.

There is no migration system. If the schema changes later, one can be added then.
