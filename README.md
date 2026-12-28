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

The boards are kept on the `pm-data` Docker volume, so they survive restarts.

## Develop

See `backend/AGENTS.md` and `frontend/AGENTS.md` for the code and tests, and `docs/` for the plan and database design.
