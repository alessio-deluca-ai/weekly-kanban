import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";
import type { LinearTask } from "../src/lib/api";
import type { BoardData } from "../src/lib/kanban";

export const seedBoard = JSON.parse(
  readFileSync(
    path.join(__dirname, "../../backend/app/seed_board.json"),
    "utf8"
  )
);

export const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);
export const card = (page: Page, id: string) => page.getByTestId(`card-${id}`);

export const waitForSave = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/boards/1") &&
      response.request().method() === "PUT" &&
      response.status() === 204
  );

export const saveThenReload = async (page: Page, change: () => Promise<void>) => {
  const saved = waitForSave(page);
  await change();
  await saved;
  await page.reload();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
};

/** Wait for the messages about Linear and the calendar, which move the cards down. */
const settled = (page: Page) => page.waitForLoadState("networkidle");

export const drag = async (page: Page, from: Locator, to: Locator) => {
  await settled(page);
  const start = await from.boundingBox();
  const end = await to.boundingBox();
  if (!start || !end) {
    throw new Error("Unable to resolve drag coordinates.");
  }
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + 120, { steps: 12 });
  await page.mouse.up();
};

/** Sign in, reset the shared board to the demo board, and open it. */
export const openSeedBoard = async (page: Page) => {
  const login = await page.request.post("/api/login", {
    data: { username: "user", password: "password" },
  });
  expect(login.ok()).toBeTruthy();
  const reset = await page.request.put("/api/boards/1", { data: seedBoard });
  expect(reset.ok()).toBeTruthy();
  await page.goto("/#/boards/1");
};

export const RED = "rgb(255, 107, 107)";

export const task = (page: Page, id: string) => page.getByTestId(`task-${id}`);
export const tasks = (scope: Page | Locator) => scope.locator('[data-testid^="task-"]');
export const toggle = (page: Page) => page.getByRole("switch", { name: "Linear tasks" });
export const calendar = (page: Page) => page.getByRole("switch", { name: "Calendar" });
export const search = async (page: Page, text: string) => {
  const field = page.getByLabel("Search cards");
  if (!(await field.isVisible())) {
    await page.getByRole("button", { name: "Search", exact: true }).click();
  }
  await field.fill(text);
};

/** Open the details of a card. */
export const openCard = async (page: Page, id: string) => {
  await card(page, id).click();
  const panel = page.getByRole("dialog", { name: "Card details" });
  await expect(panel).toBeVisible();
  return panel;
};

export const editCard = async (page: Page, id: string, fields: Record<string, string>) => {
  const panel = await openCard(page, id);
  await panel.getByRole("button", { name: "Edit" }).click();
  for (const [label, value] of Object.entries(fields)) {
    await panel.getByLabel(label, { exact: true }).fill(value);
  }
  await panel.getByRole("button", { name: "Save" }).click();
  await panel.getByRole("button", { name: "Close" }).click();
};

export const deleteCard = async (page: Page, id: string) => {
  const panel = await openCard(page, id);
  await panel.getByRole("button", { name: "Delete" }).click();
};

export const openChat = (page: Page) =>
  page.getByRole("button", { name: "Ask the AI" }).click();

export const stored = async (page: Page): Promise<BoardData> =>
  (await (await page.request.get("/api/boards/1")).json()).board;

/** Where two items are, once both are in view. */
export const boxes = async (from: Locator, to: Locator) => {
  await settled(from.page());
  await to.scrollIntoViewIfNeeded();
  await from.scrollIntoViewIfNeeded();
  const [start, end] = [await from.boundingBox(), await to.boundingBox()];
  if (!start || !end) {
    throw new Error("Unable to resolve drag coordinates.");
  }
  return { start, end };
};

export const dragOnto = async (page: Page, from: Locator, to: Locator) => {
  const { start, end } = await boxes(from, to);
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 12 });
  await page.mouse.up();
  // dnd-kit ignores clicks for 50 ms after a drop, and a copy of the card covers it
  // for 250 ms while it slides back.
  await page.waitForTimeout(300);
};

/** An invented task, instead of the ones of the demo mode. */
export const invented = (fields: Partial<LinearTask>): LinearTask => ({
  identifier: "TST-1",
  title: "Invented",
  url: "https://linear.app/test/issue/TST-1",
  priorityLabel: "High",
  dueDate: null,
  state: { name: "Backlog", type: "backlog" },
  ...fields,
});
export const showTasks = (page: Page, list: () => LinearTask[]) =>
  page.route("**/api/linear", (route) =>
    route.fulfill({ json: { demo: false, tasks: list() } })
  );

/** Answer the next question like the AI, with the change saved on the server. */
export const aiChanges = (
  page: Page,
  change: (board: BoardData) => void,
  calendarProblem: string | null = null
) =>
  page.route("**/api/boards/1/chat", async (route) => {
    const previous = await stored(page);
    const board = structuredClone(previous);
    change(board);
    await page.request.put("/api/boards/1", { data: board });
    await route.fulfill({
      json: { reply: "Changed.", board, previous, calendarProblem },
    });
  });

export const ask = async (page: Page, question: string) => {
  const message = page.getByLabel("Message", { exact: true });
  if (!(await message.isVisible())) {
    await openChat(page);
  }
  await message.fill(question);
  await page.getByRole("button", { name: "Send" }).click();
};
