# Frontend

A one-page Kanban app behind a login. The board is loaded from and saved to the backend. There is no AI yet. It is exported as a static site and served by the backend from the container. See `docs/PLAN.md` for what comes next.

## Stack

NextJS 16 (App Router), React 19, TypeScript, Tailwind CSS 4, dnd-kit for drag and drop. Vitest with Testing Library for unit tests, Playwright for end-to-end tests. `@/` maps to `src/`.

## Layout

- `src/app/page.tsx`: renders `App`
- `src/app/layout.tsx`: page metadata and fonts (Space Grotesk for headings, Manrope for body), fetched from Google at build time
- `src/app/globals.css`: the color scheme as CSS variables. Use these rather than hardcoded colors
- `src/lib/kanban.ts`: data types, `moveCard` and `createId`
- `src/lib/api.ts`: board requests. Throws `UnauthorizedError` on a 401
- `src/lib/useBoard.ts`: loads the board and saves changes, one save at a time. A failed save reloads the board
- `src/test/board.ts`: sample board for unit tests
- `src/components/App.tsx`: checks `/api/me`, then shows the login form or the board. Handles log out
- `src/components/LoginForm.tsx`: sign in form, posts to `/api/login`
- `src/components/KanbanBoard.tsx`: the change handlers, the drag context, and the loading and error states
- `src/components/KanbanColumn.tsx`: drop target, title, card list, add form
- `src/components/ColumnTitle.tsx`: editable title, saved on blur or Enter
- `src/components/KanbanCard.tsx`: draggable card with Edit and Remove buttons
- `src/components/EditCardForm.tsx`: title and details fields shown on the card while editing
- `src/components/KanbanCardPreview.tsx`: the card shown under the pointer while dragging
- `src/components/NewCardForm.tsx`: expandable form for adding a card

## Data model

`BoardData` has `columns` (ordered, each with an ordered `cardIds` list) and `cards` (keyed by card ID). A column's `cardIds` decides where a card sits and in what order. `moveCard` is a pure function that returns new columns, and accepts either a card or a column as the drop target.

## Behavior to know

- Every change saves the whole board.
- A card cannot be dragged while it is being edited.
- The whole card is the drag handle. A drag starts after 6px of movement, so buttons on the card still work.
- Only pointer dragging is set up, not keyboard dragging.

## Commands

- `npm ci`: install dependencies
- `npm run dev`: development server on port 3000
- `npm run build`: static export to `out/`
- `npm run lint`: ESLint
- `npm run test:unit`: Vitest, files in `src/**/*.test.ts(x)`
- `npm run test:e2e`: Playwright, files in `tests/`. Builds the image and runs it as a throwaway container on port 8001 with an empty database, so the real board is never touched. A new Playwright version needs `npx playwright install chromium`

Tests find elements through `data-testid="column-<id>"` and `data-testid="card-<id>"`.
