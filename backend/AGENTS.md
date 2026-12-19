# Backend

FastAPI app, managed by uv. Serves the API under `/api` and the static site at `/`.

## Layout

- `app/main.py`: the app, session middleware, health route and static site
- `app/auth.py`: login, logout and `/api/me`, with hardcoded credentials. Protect a route by adding a `CurrentUser` parameter, which returns 401 without a session
- `app/board.py`: board models, validation and the `/api/board` routes
- `app/db.py`: SQLite access. `DATABASE_PATH` sets the file, `pm.db` in the working directory by default. See `docs/DATABASE.md`
- `app/seed_board.json`: the demo board given to a new user
- `tests/`: pytest

The static site is the NextJS export in `frontend/out`. Run `npm run build` in `frontend/` first, or the app and its tests will not start.

API routes take priority over static files.

## Commands

Run from `backend/`:

- `uv sync`: install dependencies
- `uv run pytest`: run the tests
- `uv run uvicorn app.main:app --reload`: development server on port 8000

The `Dockerfile` is in the project root. To run the container, see `scripts/`.
