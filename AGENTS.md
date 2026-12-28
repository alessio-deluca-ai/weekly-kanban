# The Project Management MVP web app

## Business Requirements

This project is building a Project Management App. Key features:
- A user can sign in
- When signed in, the user sees a list of their Kanban boards, and can create, open and delete boards
- The Kanban board has fixed columns that can be renamed
- The cards on the Kanban board can be moved with drag and drop, and edited
- The user's open Linear tasks are shown on the boards, below the user's own cards. They are read-only: the app never changes Linear or saves the tasks. They are sent to the AI, for reading only, when the "Linear tasks" switch is on, and never when it is off
- A board can also be shown as a week, by due date
- The week also shows the user's Google Calendar, read-only and never saved. When the "Calendar" switch is on, the AI gets the busy hours and the free time the app worked out, never titles, places, people or notes. If the calendar cannot be read, the chat works without it and says so
- "Plan my week" asks the AI for a day, a reason and a size for each card that is late or has no date. It only proposes: Accept sets the date of one card. The app does the sums, never the AI. Linear tasks are never changed
- A change by the AI can be undone until the user changes something
- A card can have a due date. Late dates are red, except in the last column
- There is an AI chat feature in a sidebar; the AI is able to create / edit / move one or more cards

## Limitations

For the MVP, there will only be a user sign in (hardcoded to 'user' and 'password') but the database will support multiple users for future.

For the MVP, this will run locally (in a docker container)

## Technical Decisions

- NextJS frontend
- Python FastAPI backend, including serving the static NextJS site at /
- Everything packaged into a Docker container
- Use "uv" as the package manager for python in the Docker container
- Use the Claude API for the AI calls, with the official `anthropic` package. An ANTHROPIC_API_KEY is in .env in the project root
- The model name is set only in `backend/app/ai.py`
- Use SQLLite local database for the database, creating a new db if it doesn't exist
- Start and Stop server scripts for Mac, PC, Linux in scripts/

## Starting Point

A working MVP of the frontend has been built and is already in frontend. This is not yet designed for the Docker setup. It's a pure frontend-only demo.

## Color Scheme

The colors are defined once, as CSS variables in `frontend/src/app/globals.css`. Use only those names in components.

- Background `#121212`, lines and borders `#212121`, text `#f2f2f2`
- Panels, cards and secondary text: greys that stand out from the background
- Grey `#707070`: only for the edge of a field. The search box shows it only under the mouse
- Lime `#c6f432`: for one thing at a time. The main button (with `#121212` text), which is "Plan my week" in the week, the name of today, checkboxes and the keyboard focus ring. Never for long text. The selected tab is grey
- Errors: a red that is readable on dark
- All text needs a contrast of at least 4.5 to 1

## Sizes

The only font is Manrope. The sizes are also defined once, in `globals.css`. Tailwind's other steps are removed, so a class outside this list does nothing. Do not use values in square brackets for these.

- Text: 12, 14, 16, 20 and 28 pixels. Weights: 400 and 600
- Spacing: 4, 8, 12, 16, 24 and 32 pixels
- Corners: 8 pixels for cards, buttons and fields, 16 for columns and panels. Badges and the logo are round
- Text in a field is 16 pixels on a phone, as an iPhone zooms in on smaller text
- Linear cards look like the user's own cards. Only the light grey dashed edge and the small label with the ID, which is the link, differ
- A title is cut after 2 lines on the board and 3 in the week, and details after 2. The full text shows on hover, with the keyboard focus and with a tap
- Edit and delete show on hover and keyboard focus, over the card, so nothing moves. On a touch screen they always show
- Dates are short, such as 15 Jan, with the year only if it is more than 6 months away
- Calendar events are not boxes: they have only a thin line on the left
- The browser tab icon is `frontend/src/app/icon.svg`, only the letters. The logo with the circle is for the pages

## Coding standards

1. Use latest versions of libraries and idiomatic approaches as of today
2. Keep it simple - NEVER over-engineer, ALWAYS simplify, NO unnecessary defensive programming. No extra features - focus on simplicity.
3. Be concise. Keep README minimal. IMPORTANT: no emojis ever
4. When hitting issues, always identify root cause before trying a fix. Do not guess. Prove with evidence, then fix the root cause.

## Working documentation

All documents for planning and executing this project will be in the docs/ directory.
Please review the docs/PLAN.md document before proceeding.