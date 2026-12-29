# Guide

Setup, daily use and all details of the app. The short version is in the [README](../README.md).

## Setup

1. Install Docker and start it.
2. Copy `.env.example` to `.env`. For the AI, put in your [Claude API key](https://platform.claude.com/settings/keys):

   ```
   ANTHROPIC_API_KEY=your-key-here
   ```

   Without a key, leave it empty: everything works except the AI chat and "Plan my week". To see invented Linear tasks and an invented calendar, set `LINEAR_DEMO=1`.

## Run

| | Mac and Linux | Windows PowerShell |
| --- | --- | --- |
| Start | `scripts/start.sh` | `scripts/start.ps1` |
| Stop | `scripts/stop.sh` | `scripts/stop.ps1` |

The Windows scripts are not tested yet. The start script replaces any container called `pm`.

Open http://localhost:8000 and sign in with `user` and `password`. The app can be reached only from this computer, not from other devices on your network.

**To use it every day**, on Mac and Linux, set `KEEP_RUNNING=1` in `.env` and run `scripts/start.sh` again. The app then comes back by itself after a restart of the computer or of Docker, if Docker (or OrbStack) starts when you log in. `scripts/stop.sh` stops it until you start it again. Without this setting, the app is gone after a restart until you start it.

## Demo mode

`LINEAR_DEMO=1` in `.env` shows invented Linear tasks and an invented calendar, and needs no key or address. The cards are your own: they are saved as usual. The AI also works in demo mode, if there is an `ANTHROPIC_API_KEY`. Without one, the chat and "Plan my week" say `ANTHROPIC_API_KEY is not set`.

## Week

Choose "Week" at the top of a board to see its cards by day. The switch next to the dates shows the days side by side ("Columns") or below each other ("List"), remembered for each board. "Late" is first, only if something is late, and "No date" is on the right. Drag a card to a day to set its date, or to No date to remove it. Finished cards, in the last column, are shown only on their day.

A click on a card opens its details. The date and the column there do the same as dragging, also on a phone and with the keyboard: choose the last column to mark a card as done.

![The week as columns, with an invented calendar and invented Linear tasks](week.png)

![The same week as a list](week-list.png)

## Plan my week

"Plan my week" in the Week view asks the AI for a day for each of your cards that is late or has no date, except in the last column. It plans the week on the screen, from today on, Saturday and Sunday included.

![The proposals for a week, with invented data](plan.png)

- **You decide.** Nothing changes until you press Accept, which sets the date of that one card. You can also refuse, or choose another day. "Undo plan" brings back all dates from before you opened the list, until you change something else or leave the page.
- **The app does the sums.** A small card counts as 30 minutes, a medium one as 1 hour and a large one as 2 hours. Next to each day you see its free and planned hours. Each proposal says the same for its card, such as "Thu: 4 h free, this takes 1 h". One that goes over the free time is marked "Doesn't fit", with a button for the first day in that week that has room, or "No room left this week". If you change a size, the sums are done again. Sizes are not saved.
- **What is sent to the Claude API** when you press the button: the titles and details of the cards to plan, the titles and days of the cards and Linear tasks that already have a day in that week, and the free time of each day. Never your calendar events.
- **Switched off or not readable.** With "Linear" or "Calendar" switched off, the plan is made without them and says so. If one is on but cannot be read, you choose to go on without it or to stop.

The reasons are the AI's own words and can be wrong. They are only about the card: the app removes a reason that talks about free time or hours, so some proposals have none.

## AI chat

"Ask the AI" opens the chat. The AI can create, edit and move your cards, set their dates and rename columns. It cannot delete cards, or add or remove columns. It gets the whole board, your question and the earlier messages of this chat, and what is said below about Linear and the calendar.

![The AI changed a board of invented cards, and Undo AI change is offered](chat.png)

## Linear tasks

Your open Linear tasks appear on your boards, below your own cards, in the column that matches their status. Each one is a link to Linear. The app never changes anything in Linear and does not save the tasks.

1. In Linear, create a personal API key under Settings > Security & access. Read access is enough.
2. Add it to `.env` as `LINEAR_API_KEY=your-key` and start the app again.

**With the "Linear" switch on, your open Linear tasks (ID, title, status, priority and due date) are sent to the Claude API with each chat message.** "Plan my week" sends the titles and days of those in that week. The switch starts on. To stop this, turn off "Linear" at the top of the board: the tasks are then hidden, and nothing from Linear is sent, including earlier chat messages that may repeat them. Each board remembers its own switch, in this browser, so turn it off on every board where you want this. To stop it everywhere, remove `LINEAR_API_KEY` from `.env` and start the app again.

The AI can only read the tasks. The line at the top of the chat always says what it sees.

To open a task in the Linear desktop app instead of a browser tab, set `LINEAR_OPEN_IN_APP=1` in `.env` and start the app again. The Linear app must be installed: without it, a click does nothing or shows a message of the browser.

![A board with invented cards and, inside a dashed line, invented Linear tasks](board.png)

## Google Calendar

Your events appear in the week, in grey at the top of each day. The app only reads them and never saves them.

1. In Google Calendar on a computer, open the settings of your calendar and copy "Secret address in iCal format". Anyone with this address can read your calendar, so treat it like a password.
2. Add it to `.env` as `GOOGLE_CALENDAR_ICS_URL=your-address` and start the app again. For several calendars, put commas between the addresses.

**With the "Calendar" switch on, the hours you are busy this week and next week, and your free time per day, are sent to the Claude API with each chat message.** "Plan my week" sends the free time of that week. Never titles, places, people or notes. The switch starts on. To stop this, turn off "Calendar" at the top of the board: the events are then hidden, and nothing from the calendar is sent. Each board remembers its own switch, in this browser. To stop it everywhere, remove `GOOGLE_CALENDAR_ICS_URL` from `.env` and start the app again.

Free time counts from 09:00 to 18:00 on every day. To change that, set `FREE_TIME_HOURS=08:30-17:00` in `.env`. Events marked as "free" in Google do not count as busy.

If a calendar cannot be read, the chat still works, but without any calendar data, and says so.

Google can take some hours to pass on a change to this address. "Refresh" shows what Google gives at that moment.

## Undo

After you delete a card, "Card deleted" has an "Undo" button for 10 seconds. It puts the card back in its place, with its date and details, and keeps what else you changed on this page. If the board changed somewhere else, such as in another browser tab, it changes nothing and says so.

After the AI changes a board, "Undo AI change" brings it back exactly as it was. It is offered until you change something yourself or leave the page.

## Data

The boards are kept on the `pm-data` Docker volume, so they survive restarts, and also `scripts/stop.sh`.

## Develop

The frontend is NextJS, exported as a static site. The backend is Python with FastAPI and SQLite, and also serves the site. See `backend/AGENTS.md` and `frontend/AGENTS.md` for the code and tests, `docs/PLAN.md` for the plan and `docs/DATABASE.md` for the database.

The pictures are taken by `frontend/pictures/take.mjs`, with invented data only.
