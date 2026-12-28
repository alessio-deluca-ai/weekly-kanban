# Project Management MVP

Kanban boards with an AI assistant that can create, edit and move cards. It runs locally in one Docker container.

## Setup

1. Install Docker and start it.
2. Copy `.env.example` to `.env` and put in your [Claude API key](https://platform.claude.com/settings/keys):

   ```
   ANTHROPIC_API_KEY=your-key-here
   ```

## Run

| | Mac and Linux | Windows PowerShell |
| --- | --- | --- |
| Start | `scripts/start.sh` | `scripts/start.ps1` |
| Stop | `scripts/stop.sh` | `scripts/stop.ps1` |

Open http://localhost:8000 and sign in with `user` and `password`.

## Linear board

A read-only board with your open Linear tasks, next to your own boards. The app never changes anything in Linear, does not save the tasks and never sends them to the AI.

1. In Linear, create a personal API key under Settings > Security & access. Read access is enough.
2. Add it to `.env` as `LINEAR_API_KEY=your-key` and start the app again.

To try it without a key, set `LINEAR_DEMO=1` in `.env`. The board then shows invented tasks:

![The Linear board in demo mode, with invented tasks](docs/linear-board.png)

## Data

The boards are kept on the `pm-data` Docker volume, so they survive restarts.

## Develop

See `backend/AGENTS.md` and `frontend/AGENTS.md` for the code and tests, and `docs/` for the plan and database design.
