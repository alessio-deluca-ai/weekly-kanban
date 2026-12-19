# Backend

FastAPI app, managed by uv. Serves the API under `/api` and the static site at `/`.

## Layout

- `app/main.py`: the app, its routes and the static site
- `static/`: placeholder page, replaced by the NextJS export in Part 3
- `tests/`: pytest

API routes take priority over static files.

## Commands

Run from `backend/`:

- `uv sync`: install dependencies
- `uv run pytest`: run the tests
- `uv run uvicorn app.main:app --reload`: development server on port 8000

The `Dockerfile` is in the project root. To run the container, see `scripts/`.
