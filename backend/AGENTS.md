# Backend

FastAPI app, managed by uv. Serves the API under `/api` and the static site at `/`.

## Layout

- `app/main.py`: the app, session middleware, health route and static site
- `app/auth.py`: login, logout and `/api/me`, with hardcoded credentials. Protect a route by adding a `CurrentUser` parameter, which returns 401 without a session
- `app/board.py`: board models, validation and the `/api/boards` routes: list, create, read, save, rename and delete. A board the user does not own gives a 404
- `app/db.py`: SQLite access. `DATABASE_PATH` sets the file, `pm.db` in the working directory by default. See `docs/DATABASE.md`
- `app/chat.py`: `/api/boards/{id}/chat`. Sends the AI that board, history and question, then checks and saves any updated board. The AI cannot delete cards. It lists the cards whose due date it was asked to change, and every other card keeps its stored date. With `linear` on, it also gets the open Linear tasks as marked data, and an answer that uses one as a card or changes its date is refused. With `calendarTimeZone` set, it also gets the busy hours and free time. If a calendar cannot be read it gets none, is told so, and `calendarProblem` says why. The app, not the AI, works out what is late. `/api/boards/{id}/undo` goes back to the board before the AI's change, or puts back a deleted card, only if nothing changed since
- `app/ai.py`: calls the Claude API, using Structured Outputs. Holds the model name and the longest answer allowed. Raises `AIError` with a message safe to show the user
- `app/linear.py`: `/api/linear`, the user's open Linear tasks with their status, and `/api/linear/status`, whether there is a key or demo mode. Read queries only, a test forbids the other kind. Never save the tasks, log the key, or pass the key to the AI. Only `chat.py` passes the tasks on, when the switch is on. With `LINEAR_OPEN_IN_APP=1` the links, already checked to be on `linear.app`, start with `linear://`. Raises `LinearError` with a message safe to show the user
- `app/linear_demo.py`: the invented tasks shown when `LINEAR_DEMO=1`. Tests and screenshots use invented tasks only
- `app/google_calendar.py`: `/api/calendar`, the events of one week in the browser's time zone, and `/api/calendar/status`. `icalendar` and `recurring-ical-events` read the calendars and work out repeating events. Never save the events, or let the secret address reach a log, a message, the browser or the AI. Only `https://calendar.google.com` is allowed, without redirects
- `app/free_time.py`: the busy hours and free time of this week and next week as text for the AI. The app does all sums. Never add a title here
- `app/plan.py`: `/api/boards/{id}/plan` asks the AI for proposals and changes nothing. An answer with an unknown, repeated or missing card, or a day that cannot be planned, is refused as a whole. A reason about free time or how full a day is becomes empty (`ABOUT_TIME`), as only the app may say that. If Linear or the calendar is on but cannot be read, it returns `problems` without asking the AI. `/plan/accept` sets the date of one card, only if the board is still the one the user sees. Undo uses the route in `chat.py`
- `app/calendar_demo.py`: the invented calendar shown when `LINEAR_DEMO=1`
- `app/seed_board.json`: the demo board given to a new user
- `tests/`: pytest

The static site is the NextJS export in `frontend/out`. Run `npm run build` in `frontend/` first, or the app and its tests will not start.

API routes take priority over static files.

## Commands

Run from `backend/`:

- `uv sync`: install dependencies
- `uv run pytest`: run the tests, without the live AI tests
- `uv run --env-file ../.env pytest -m live`: run the live AI tests. These call the Claude API and cost a little
- `uv run uvicorn app.main:app --reload`: development server on port 8000

The `Dockerfile` is in the project root. To run the container, see `scripts/`.
