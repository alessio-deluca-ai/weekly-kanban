# Frontend

A Kanban app behind a login, with a list of boards and a page for each. Boards are loaded from and saved to the backend. An AI chat sidebar can answer questions and change the board. It is exported as a static site and served by the backend from the container. See `docs/PLAN.md` for what comes next.

## Stack

NextJS 16 (App Router), React 19, TypeScript, Tailwind CSS 4, dnd-kit for drag and drop. Vitest with Testing Library for unit tests, Playwright for end-to-end tests. `@/` maps to `src/`.

## Layout

- `src/app/page.tsx`: renders `App`
- `src/app/layout.tsx`: page metadata and the font (Manrope), fetched from Google at build time
- `src/app/icon.svg`, `icon.png` (32), `apple-icon.png` (180), `favicon.ico` (16 and 32): the icons for small sizes. NextJS adds them to the page by their names
- `src/app/globals.css`: the color scheme and the only sizes there are. Use these rather than hardcoded values
- `src/lib/kanban.ts`: data types, `moveCard`, `removeCard`, `putBackCard` and `createId`
- `src/lib/dropTarget.ts`: picks the column or card a dragged card is dropped on
- `src/lib/useBoardId.ts`: the open board, read from the page address (`#/boards/<id>`). Anything else means the board list
- `src/lib/api.ts`: board and chat requests. Throws `UnauthorizedError` on a 401, and `ApiError` with a message for the user on other errors
- `src/lib/useBoard.ts`: loads one board and saves its changes, one save at a time. A failed save reloads the board. Also keeps the last change by the AI for Undo, until anything else changes the board
- `src/lib/week.ts`: the days of a week, and which place of it a card belongs in or may be dropped on
- `src/lib/weekPlaces.ts`: the type of a place (a day, Late or No date) with all that is in it
- `src/lib/useView.ts`: Board or Week, and the week as columns or as a list, remembered for each board in `localStorage`
- `src/lib/useChatOpen.ts`: whether the chat is open, remembered in the same way. Closed at first
- `src/lib/useDeletedCard.ts`, `src/components/DeletedMessage.tsx`: the card deleted last and its Undo, for 10 seconds
- `src/lib/useDragSensors.ts`: how a drag starts, and what is under the pointer when it ends
- `src/lib/dates.ts`, `src/lib/useToday.ts`: days on the browser's clock, which decides if a card is late
- `src/lib/useLinearTasks.ts`: loads the Linear tasks on opening, on switching them on and on Refresh, never by itself. Remembers the switch for each board in `localStorage`
- `src/lib/useCalendar.ts`: the same for the calendar, for the week on the screen
- `src/lib/usePlan.ts`: the steps of "Plan my week" and what the user chose in the list. Only `accept` changes the board, and the board is locked while the list is open
- `src/lib/plan.ts`: the sums for each day, which proposals do not fit, and the first day with room for them
- `src/lib/linearMatch.ts`: picks the column for a Linear status, by name, then by type, then the first column
- `src/lib/reducedMotion.ts`: no drop animation if the user asked for less motion
- `src/test/board.ts`: sample board for unit tests
- `src/components/App.tsx`: checks `/api/me`, then shows the login form, the board list or a board. Handles log out
- `src/components/LoginForm.tsx`: sign in form, posts to `/api/login`
- `src/components/BoardList.tsx`: lists, creates, renames and deletes boards. Deleting asks first
- `src/components/Header.tsx`: the top bar of both pages
- `src/components/Logo.tsx`: `public/logo.png`, cropped to its circle
- `src/components/KanbanBoard.tsx`: the change handlers, the top bar, the open card, and the loading and error states
- `src/components/BoardView.tsx`: the columns, with their drag context
- `src/components/WeekView.tsx`: the week, with its own drag context. It works out what is in each place once, for both layouts. `WeekColumn.tsx` shows a place as a column, and No date in both layouts. `WeekRow.tsx` shows it as a row, with `WeekLine.tsx` for each line
- `src/components/DayName.tsx`, `DropHint.tsx`: the name and hours of a day, and the edge and message under a dragged card, for both layouts
- `src/components/CardDetails.tsx`: all of one card in a modal `<dialog>`: text, date, column menu, Edit and Delete
- `src/components/ViewTabs.tsx`, `WeekNavigation.tsx`, `BoardToolbar.tsx`, `SearchBox.tsx`: the parts of the top bar. `BoardToolbar.tsx` also has the messages about Linear and the calendar
- `src/components/PlanPanel.tsx`: the list of proposals, in place of No date. Over the page on a narrow screen
- `src/components/styles.ts`: the looks of fields and buttons
- `src/components/CardText.tsx`: the title, the preview of the details and the grey line of a card, shared by the user's own cards and Linear tasks
- `src/components/OpenCardButton.tsx`, `LinearLink.tsx`: the title as a button or a link that covers its whole card
- `src/components/LinearGroup.tsx`: the Linear tasks of one column, with one dashed line around them
- `src/components/DueDate.tsx`, `src/components/DueDateField.tsx`: show and edit a due date
- `src/components/ChatSidebar.tsx`: AI chat. Keeps the messages, which are lost on refresh
- `src/components/KanbanColumn.tsx`: drop target, title, card list, add form
- `src/components/ColumnTitle.tsx`: editable title, saved on blur or Enter
- `src/components/KanbanCard.tsx`: draggable card. A click opens its details
- `src/components/EditCardForm.tsx`: title, details and due date fields, in the details panel
- `src/components/icons.tsx`: inline SVG icons. An icon-only button needs an `aria-label` and a `title`
- `src/components/KanbanCardPreview.tsx`: the card shown under the pointer while dragging
- `src/components/NewCardForm.tsx`: expandable form for adding a card

## Data model

`BoardData` has `columns` (ordered, each with an ordered `cardIds` list) and `cards` (keyed by card ID). A column's `cardIds` decides where a card sits and in what order. `moveCard` is a pure function that returns new columns, and accepts either a card or a column as the drop target.

## Behavior to know

- Every change saves the whole board.
- Columns share the full width and the page does not scroll: the board scrolls under the top bar, without a scrollbar, and the column names stay in view. All columns are as tall as the longest, so each takes a dropped card anywhere. The board scrolls sideways when columns reach their minimum width. On a phone the columns stack and the page scrolls.
- While the AI is answering, the board is read-only (`inert`). Pending saves finish before the question is sent.
- A card cannot be dragged while there is text in the search box.
- A date in the details panel is saved at once. An emptied field changes nothing, only "Remove date" does. The column menu moves the card to the end of the user's own cards.
- Escape in the edit form goes back to the details, and a second one closes the panel. The focus then goes back to the card.
- Linear tasks are never part of `BoardData`, so they are not saved or used as drop targets. The page tells the server only whether the switch is on, and the server gives the tasks to the AI. Chat messages from when it was on are not sent. The same goes for calendar events, where the page sends only its time zone while it is off. A card dropped on one goes to the end of the user's own cards.
- An open edit form starts again if the text of its card changes, so old text is never saved over it.
- The whole card is the drag handle. A mouse drag starts after 6px of movement, so a click still opens the card. A touch drag starts after a short press, so a swipe still scrolls.
- The pointer decides where a card is dropped, not the corners of the dragged card. dnd-kit only knows the target it drew last, so `useDragSensors.ts` draws each movement at once and counts the release as a movement. Use `dropTarget(event)`, not `event.over`, which is one drawing behind.
- Undo of a deleted card goes through `/undo`, which refuses if the server has another board than the screen. It also ends "Undo AI change", "Undo plan" and an open plan, as those would take the card away again.
- Keyboard dragging is not set up.
- Safari skips buttons and links on Tab unless they have a `tabIndex`, so they have one.

## Commands

- `npm ci`: install dependencies
- `npm run dev`: development server on port 3000. Forwards `/api` to a backend on port 8000, so start the app or the backend first
- `npm run build`: static export to `out/`
- `npm run lint`: ESLint
- `node pictures/take.mjs`: takes the pictures of the README and the guide again, with invented data. Needs Docker, ffmpeg and the key in `../.env`, asks the real AI, and costs a little
- `npm run test:unit`: Vitest, files in `src/**/*.test.ts(x)`
- `LIVE=1 npm run test:e2e`: only the tests tagged `@live`, which call the real AI and cost a little
- `npm run test:e2e`: Playwright, files in `tests/`, in Chromium and in WebKit, the engine of Safari. `--project=webkit` runs only one. The week opens as columns, and the projects `chromium-list` and `webkit-list` run the tests that use it again as a list. Builds the image and runs it as a throwaway container on port 8001 with an empty database and invented Linear tasks, so the real board and tasks are never touched. To run two parts at the same time, give each its own `E2E_PORT` and `--output`, and use `--shard`. A new Playwright version needs `npx playwright install chromium webkit`

Tests find elements through `data-testid="column-<id>"` and `data-testid="card-<id>"`. Linear tasks have `data-testid="task-<ID>"`, the rows or columns of the week and No date `data-testid="week-<late, day or none>"`, calendar events `data-testid="event"`, and rows of a plan `data-testid="proposal-<id>"` and `data-testid="planned-<id>"`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
