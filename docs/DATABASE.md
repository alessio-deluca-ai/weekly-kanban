# Database

Status: approved.

SQLite, accessed with Python's built-in `sqlite3` module. Each user can have several boards, each stored as a single JSON document that includes its cards.

## Schema

```sql
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users (id),
    name TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

- `boards.id` is never reused, so a page still open on a deleted board cannot save over a newer one.
- `name` is 1 to 100 characters. Two boards can have the same name.
- `data` is the board JSON. A card belongs to the board whose JSON holds it, so deleting a board deletes its cards.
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
      "details": "Draft quarterly themes.",
      "dueDate": "2027-01-15"
    }
  }
}
```

`dueDate` is a day without a time. A card without one does not have the field, so boards saved before due dates existed need no change.

The order of `columns` is the order on screen, and the order of `cardIds` is the order within a column.

SQLite does not check the JSON. The backend checks these rules before each save:

- The column IDs and their order match the stored board. Only titles can change.
- Every card in `cards` appears in exactly one column, exactly once.
- Every ID in `cardIds` exists in `cards`.
- Each key in `cards` matches that card's `id`.
- Card and column titles are not blank.
- A new card's ID starts with `card-`. Linear tasks have other IDs, so they can never be saved.

## Reading and saving

- Read: find the board by its ID and the signed-in username. Another user's board is treated as missing.
- Create: a new board has the demo board's five columns and no cards.
- Save: replace the whole `data` value and set `updated_at`. The last write wins, so with two tabs open, the later save overwrites the earlier one.
- AI changes: saved only if the board is unchanged since the AI was asked. Otherwise the stored board is kept and the user sees an error.

## Creation and seeding

At startup the backend:

1. Creates the database file and tables if they don't exist
2. Adds the user `user` if missing
3. Gives a newly added user the demo board, named "My board" (five columns, eight cards). Deleting every board does not bring it back

Existing boards are kept. The demo board is in `backend/app/seed_board.json`.

## Location

The file is `/data/pm.db` in the container, on a Docker volume named `pm-data`. It survives stopping, restarting and rebuilding the container. Tests use a temporary file instead.

To start over, stop the app and run `docker volume rm pm-data`. This permanently deletes all saved boards.

## Why one JSON document

The app always loads and saves the whole board, and the AI reads and returns a whole board too. One document keeps both simple. The cost is that searching or reporting across cards in SQL would be harder, and the MVP needs neither.

## Upgrading from the first schema

The first schema allowed one board per user, with `user_id` as the primary key. At startup, the backend moves such boards to the current schema in one transaction, naming each "My board". An older version of the app cannot read the database after that.

There is no general migration system.
