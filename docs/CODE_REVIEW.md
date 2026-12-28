Note: the AI chat moved to the Claude API on 28 December 2026. This review describes the app as it was before.

# Code review

Date: 2026-12-20. Scope: the whole codebase, including the uncommitted Part 10 work.

## Checks

| Check | Result |
| --- | --- |
| pytest | 62 passed, 3 live tests not run |
| Vitest | 32 passed |
| Playwright | 12 passed, live test not run |
| TypeScript, ESLint, `npm audit` | Clean |

Not checked: the live AI tests, which cost money, and the Windows scripts.

After fixing all findings: pytest 69 passed, Vitest 34 passed, Playwright 14 passed. Each fix has an automated test except 4, which was checked by signing in through the development server.

## Findings

| # | Priority | Finding | Status |
| --- | --- | --- | --- |
| 1 | High | The AI can erase changes made while it is thinking | Fixed |
| 2 | Medium | Cards cannot be dragged by touch | Fixed |
| 3 | Medium | A stuck AI can lock the board for about 3 minutes | Fixed |
| 4 | Medium | `npm run dev` cannot sign in | Fixed |
| 5 | Low | Blank titles are accepted by the server | Fixed |
| 6 | Low | A garbled AI response gives a 500 error | Fixed |
| 7 | Low | An open edit form can undo the AI's edit | Fixed |
| 8 | Low | "No details yet." is saved as real text | Fixed |

### 1. The AI can erase changes made while it is thinking

Where: `chat()` in `backend/app/chat.py`.

The server reads the board, waits for the AI, then saves the AI's version over whatever is stored by then. The read-only lock exists only in the page that asked, so a refresh or a second tab can still edit. Reproduced: a card saved during the wait was gone afterwards, with no error.

Fix: save the AI's board only if the stored board has not changed since it was read. Otherwise keep the stored board and return an error.

### 2. Cards cannot be dragged by touch

Where: the drag sensors in `frontend/src/components/KanbanBoard.tsx`.

Reproduced with simulated touch in Chromium: the browser takes the movement as a scroll and cancels the drag. Mouse dragging works.

Fix: use separate mouse and touch sensors, with a short press to start a touch drag.

### 3. A stuck AI can lock the board for about 3 minutes

Where: `ask()` in `backend/app/ai.py`.

The 60 second timeout applies to each attempt, and the OpenAI library retries twice by default. Reproduced: 3 attempts.

Fix: turn the retries off. The user can send the question again.

### 4. `npm run dev` cannot sign in

Where: `frontend/next.config.ts`.

Nothing forwards `/api` to the backend, so login returns 404 on port 3000. Reproduced.

Fix: forward `/api` to port 8000 in development.

### 5. Blank titles are accepted by the server

Where: `replace_board()` in `backend/app/board.py`.

The forms block blank titles, but the server saved blank card and column titles from the AI. Reproduced.

Fix: reject blank titles on every save.

### 6. A garbled AI response gives a 500 error

Where: `ask()` in `backend/app/ai.py`.

A 200 response from OpenRouter that is not valid JSON, or is not labelled as JSON, is not handled, so the user sees "Something went wrong" instead of a clear AI error. Reproduced.

Fix: treat it as an AI error.

### 7. An open edit form can undo the AI's edit

Where: `frontend/src/components/EditCardForm.tsx`.

If the AI changes a card while its edit form is open, the form keeps the old text, and Save puts it back. Found by reading the code, then reproduced with a test.

Fix: close the form when the card's text changes.

### 8. "No details yet." is saved as real text

Where: `handleAddCard` in `frontend/src/components/KanbanBoard.tsx`.

The placeholder appears in the edit box and is sent to the AI as if the user wrote it.

Fix: save empty details, and show the placeholder only on screen.

## Accepted

The hardcoded login is in the MVP requirements, and the scripts publish the app only on `127.0.0.1`.
