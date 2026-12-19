# Frontend

A one-page Kanban app behind a login. Board state is in memory, so a refresh resets it. There is no persistence or AI yet. It is exported as a static site and served by the backend from the container. See `docs/PLAN.md` for what comes next.

## Stack

NextJS 16 (App Router), React 19, TypeScript, Tailwind CSS 4, dnd-kit for drag and drop. Vitest with Testing Library for unit tests, Playwright for end-to-end tests. `@/` maps to `src/`.

## Layout

- `src/app/page.tsx`: renders `App`
- `src/app/layout.tsx`: page metadata and fonts (Space Grotesk for headings, Manrope for body), fetched from Google at build time
- `src/app/globals.css`: the color scheme as CSS variables. Use these rather than hardcoded colors
- `src/lib/kanban.ts`: data types, `initialData`, `moveCard` and `createId`
- `src/components/App.tsx`: checks `/api/me`, then shows the login form or the board. Handles log out
- `src/components/LoginForm.tsx`: sign in form, posts to `/api/login`
- `src/components/KanbanBoard.tsx`: owns the board state, the change handlers and the drag context
- `src/components/KanbanColumn.tsx`: drop target, editable title, card list, add form
- `src/components/KanbanCard.tsx`: draggable card with a Remove button
- `src/components/KanbanCardPreview.tsx`: the card shown under the pointer while dragging
- `src/components/NewCardForm.tsx`: expandable form for adding a card

## Data model

`BoardData` has `columns` (ordered, each with an ordered `cardIds` list) and `cards` (keyed by card ID). A column's `cardIds` decides where a card sits and in what order. `moveCard` is a pure function that returns new columns, and accepts either a card or a column as the drop target.

## Behavior to know

- Users can rename columns and add, delete and move cards. Cards cannot be edited yet (Part 7).
- Column titles update state on every keystroke.
- The whole card is the drag handle. A drag starts after 6px of movement, so buttons on the card still work.
- Only pointer dragging is set up, not keyboard dragging.

## Commands

- `npm ci`: install dependencies
- `npm run dev`: development server on port 3000
- `npm run build`: static export to `out/`
- `npm run lint`: ESLint
- `npm run test:unit`: Vitest, files in `src/**/*.test.ts(x)`
- `npm run test:e2e`: Playwright, files in `tests/`. Runs against the container on port 8000, so run `scripts/start.sh` first, and again after any code change. A new Playwright version needs `npx playwright install chromium`

Tests find elements through `data-testid="column-<id>"` and `data-testid="card-<id>"`.
