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

## Linear tasks

Your open Linear tasks appear on your boards, below your own cards, in the column that matches their status. Each one is a link to Linear. The app never changes anything in Linear, does not save the tasks and never sends them to the AI.

1. In Linear, create a personal API key under Settings > Security & access. Read access is enough.
2. Add it to `.env` as `LINEAR_API_KEY=your-key` and start the app again.

The "Linear tasks" switch hides or shows them, and each board remembers it.

To try it without a key, set `LINEAR_DEMO=1` in `.env`. The boards then show invented tasks, with a dashed edge:

![A board with cards and invented Linear tasks](docs/linear-tasks.png)

## Data

The boards are kept on the `pm-data` Docker volume, so they survive restarts.

## Develop

See `backend/AGENTS.md` and `frontend/AGENTS.md` for the code and tests, and `docs/` for the plan and database design.
