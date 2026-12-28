# Project Management MVP

Kanban boards with a weekly view and an AI assistant that can create, edit and move cards. It runs locally in one Docker container.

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

## Week

Choose "Week" at the top of a board to see its cards by due date: Late, Monday to Sunday, and No date. Drag a card to a day to set its date, or to No date to remove it. Finished cards, in the last column, are shown only on their day.

![The week of a board, with invented Linear tasks](docs/week.png)

## Linear tasks

Your open Linear tasks appear on your boards, below your own cards, in the column that matches their status. Each one is a link to Linear. The app never changes anything in Linear and does not save the tasks.

1. In Linear, create a personal API key under Settings > Security & access. Read access is enough.
2. Add it to `.env` as `LINEAR_API_KEY=your-key` and start the app again.

**With the "Linear tasks" switch on, your open Linear tasks (ID, title, status, priority and due date) are sent to the Claude API with each chat message.** The switch starts on. To stop this, turn off "Linear tasks" at the top of the board: the tasks are then hidden, and nothing from Linear is sent, including earlier chat messages that may repeat them. Each board remembers its own switch, in this browser, so turn it off on every board where you want this. To stop it everywhere, remove `LINEAR_API_KEY` from `.env` and start the app again.

The AI can only read the tasks. The line at the top of the chat always says what it sees.

To try it without a key, set `LINEAR_DEMO=1` in `.env`. The boards then show invented tasks, with a dashed edge:

![A board with cards and invented Linear tasks](docs/linear-tasks.png)

## Undo

After the AI changes a board, "Undo AI change" brings it back exactly as it was. It is offered until you change something yourself or leave the page.

## Data

The boards are kept on the `pm-data` Docker volume, so they survive restarts.

## Develop

See `backend/AGENTS.md` and `frontend/AGENTS.md` for the code and tests, and `docs/` for the plan and database design.
