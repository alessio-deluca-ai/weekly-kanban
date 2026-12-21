# Project plan

Work through the parts in order. Check items off as they are done. A part is complete only when its tests pass and its success criteria are met. Parts marked "User sign-off" stop until the user approves.

## Agreed decisions

- Board storage: one JSON document per board in SQLite (one per user until Part 11). Each save replaces the whole board, so the last write wins.
- Login: the backend checks the credentials and sets a signed session cookie. All board and AI routes require it.
- Persistence: the SQLite file lives in a Docker volume and survives restarts.
- First board: a new user starts with the demo's five columns and sample cards.
- Columns are fixed: they can be renamed, but not added, removed or reordered, by the user or the AI.
- Chat history: kept in the browser only and cleared on refresh. The frontend sends it with each question.

## Architecture

One container, one port (8000). FastAPI serves the API under `/api` and the static NextJS export at `/`.

| Route | Purpose | Added in |
| --- | --- | --- |
| `GET /api/health` | Health check | Part 2 |
| `POST /api/login`, `POST /api/logout`, `GET /api/me` | Session | Part 4 |
| `GET /api/boards`, `POST /api/boards` | List and create boards | Part 11 |
| `GET`, `PUT`, `PATCH`, `DELETE /api/boards/{id}` | Read, replace, rename and delete a board | Part 11, replacing `/api/board` from Part 6 |
| `POST /api/boards/{id}/chat` | AI chat, with optional board update | Part 11, replacing `/api/chat` from Part 9 |

Tests: pytest (backend), Vitest (frontend units), Playwright (end to end, against the container).

## Part 1: Plan

- [x] Expand this document with substeps, tests and success criteria
- [x] Create `frontend/AGENTS.md` describing the existing code
- [x] User approves the plan

Success criteria: the user has approved this document. **User sign-off.**

## Part 2: Scaffolding

- [x] Create the FastAPI project in `backend/`, managed by uv, with a committed `uv.lock`
- [x] Add `GET /api/health`
- [x] Serve a placeholder static page at `/` that calls `/api/health` and shows the result
- [x] Write the `Dockerfile` and `.dockerignore` (excluding `.env`, `node_modules` and build output)
- [x] Write start and stop scripts in `scripts/`: one `.sh` pair for Mac and Linux, one `.ps1` pair for Windows
- [x] Update `backend/AGENTS.md` and `scripts/AGENTS.md`

Tests:
- [x] pytest: the health route returns 200, and `/` returns HTML
- [x] Manual: start, open the page, stop, start again

Success criteria: one command starts the app, `http://localhost:8000` shows the page with a live API result, and one command stops it. The Windows scripts cannot be run on this Mac, so they need a check on a PC.

## Part 3: Add in frontend

- [x] Upgrade NextJS and other dependencies to clear the known security warnings (`npm audit`), then rerun the existing tests
- [x] Set `output: "export"` in `next.config.ts`
- [x] Make the Docker build multi-stage: Node builds the site, and the Python image copies `out/`
- [x] Replace the placeholder page with the exported site
- [x] Point Playwright at the container on port 8000

The fonts come from Google at build time, so the Docker build needs internet access.

Tests:
- [x] Vitest: existing tests pass, plus tests for card removal and moves to an empty column
- [x] pytest: `/` and its static assets are served, and an unknown `/api` path returns 404
- [x] Playwright: the existing load, add and move tests pass against the container

Success criteria: the demo board works at `/` from the container, with no Node process running.

## Part 4: Fake user sign in

- [x] Add login, logout and "me" routes with the hardcoded credentials `user` / `password`
- [x] Use an HTTP-only, SameSite signed cookie. The signing key is generated at startup, so a restart signs the user out
- [x] Add a reusable backend dependency that returns 401 without a valid session
- [x] Add a login form using the project colors, with an error message for bad credentials
- [x] Show the login form or the board depending on `/api/me`, and add a log out button

The static page itself is public. The API is what gets protected.

Tests:
- [x] pytest: good login, bad login, logout, `/api/me` with and without a session, tampered cookie
- [x] Vitest: the form submits, shows errors, and switches to the board on success
- [x] Playwright: log in, refresh and stay logged in, log out, rejected login

Success criteria: the board is visible only after login, and logout returns to the form.

## Part 5: Database modeling

- [x] Write `docs/DATABASE.md` covering the schema, the board JSON format, creation and seeding
- [x] User approves `docs/DATABASE.md`

Proposed starting point:

- `users`: `id`, `username` (unique)
- `boards`: `user_id` (primary key, references `users`), `data` (JSON text), `updated_at`

Making `user_id` the primary key enforces one board per user. The JSON uses the frontend's existing `BoardData` shape. The password stays hardcoded in the backend for the MVP, so it is not stored.

Success criteria: the user has approved `docs/DATABASE.md`. **User sign-off.**

## Part 6: Backend board API

- [x] Create the database, tables, user and seed board at startup if they don't exist
- [x] Add Pydantic models matching `BoardData`
- [x] Add `GET /api/board` and `PUT /api/board` for the signed-in user
- [x] Reject a board with 422 if its column IDs or order differ from the stored ones, or if any card is missing, unlisted or listed twice
- [x] Mount a Docker volume for the database in the start scripts

Tests (pytest, using a temporary database):
- [x] A missing database is created and seeded, and an existing one is left unchanged
- [x] A saved board is read back identically
- [x] Each invalid board case returns 422 and leaves the stored board unchanged
- [x] Both routes return 401 without a session
- [x] Two users' boards stay separate

Success criteria: all tests pass, and a saved board survives a stop and start of the container.

## Part 7: Frontend + backend

- [x] Add a small API client
- [x] Load the board from the API after login, with loading and error states
- [x] Save after each add, edit, delete, move and rename. Saves are sent one at a time, in order
- [x] Save a column rename on blur or Enter, not on every keystroke
- [x] Add card editing: an Edit button opens title and details fields on the card, with Save and Cancel
- [x] If a save fails, show an error and reload the board from the server
- [x] Return to the login form on a 401

Tests:
- [x] Vitest with a mocked API: load, each change, edit and cancel, failed save, 401
- [x] Playwright: add, edit, move, rename and delete, each still correct after a refresh
- [x] Playwright: dragging still works, and the Edit fields don't start a drag
- [x] Playwright runs against a throwaway container with an empty database, never the user's volume

Success criteria: every board change survives a refresh and a container restart.

## Part 8: AI connectivity

Requires `.env` with `OPENROUTER_API_KEY` in the project root (the user will add it).

- [x] Pass `.env` to the container at run time, never copying it into the image
- [x] Add an AI module that calls OpenRouter with `openai/gpt-oss-120b`
- [x] Return a clear error if the key is missing or the call fails

Tests:
- [x] pytest with a mocked call: the request has the right model, and failures are handled
- [x] Live test, run separately from the normal suite: "What is 2+2?" returns an answer containing 4

Success criteria: the live test passes from inside the container.

## Part 9: AI chat with board updates

- [x] Add `POST /api/chat`, taking the question and conversation history
- [x] Send the AI the current board, the history and the question
- [x] Use Structured Outputs: `reply` (text) and `board` (a full updated board, or null)
- [x] Set OpenRouter's `require_parameters` so that only providers supporting Structured Outputs are used
- [x] Give new AI-created cards an ID on the backend
- [x] Validate the AI's board with the Part 6 rules and save it only if valid. Otherwise keep the stored board and return an error
- [x] Treat an AI board that leaves out an existing card as invalid, so the AI cannot delete cards
- [x] Return the reply and the updated board, if any

Strict output schemas need fixed field names, but `BoardData.cards` is keyed by card ID. The AI will therefore use columns containing a list of cards, and the backend will convert to and from `BoardData`.

Tests:
- [x] pytest with mocked AI: reply only, create, edit, move, several changes at once, invalid board, malformed output, AI failure, 401
- [x] pytest: conversion to the AI format and back leaves the board unchanged
- [x] Live: a question leaves the board alone, and a request to create and move cards changes only those cards

Success criteria: the AI can create, edit and move one or more cards, and bad AI output never changes the stored board.

## Part 10: AI chat sidebar

- [x] Add a sidebar with message history, input, a "thinking" state and error messages, using the project colors
- [x] Keep the history in browser memory
- [x] Apply the returned board immediately when the AI changes it
- [x] Finish pending saves before sending a question, and make the board read-only until the reply arrives, so neither side overwrites the other
- [x] Make the sidebar collapsible, and usable on narrow screens
- [x] Write a minimal `README.md` with setup and run steps

Tests:
- [x] Vitest with a mocked API: send, reply, board update, error, read-only while waiting
- [x] Playwright with a mocked chat response: the board updates without a refresh
- [x] Live: ask the AI to add a card, see it appear, refresh, and it is still there

Success criteria: a user can log in, manage cards by hand or through chat, and see every change persist.

## Part 11: Multiple boards

- [x] Allow several named boards per user, moving existing boards to the new schema at startup
- [x] Add routes to list, create, read, save, rename and delete boards, and give each board its own chat route
- [x] Add a board list page with create, rename and delete. Deleting asks first
- [x] Keep the open board in the page address, so refresh and the back button work

Tests:
- [x] pytest: list, create, rename, delete, cards stay on their own board, other users' boards give 404, and a database from the first schema keeps its board
- [x] Vitest: the list, create, rename, confirm and cancel a delete, errors, and moving between the list and a board
- [x] Playwright: create a board, add a card, refresh, check the other board, rename and delete

Success criteria: a user can keep separate boards, and existing boards survive the upgrade.
