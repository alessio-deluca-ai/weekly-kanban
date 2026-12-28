import { devices, expect, test, type Page } from "@playwright/test";
import {
  aiChanges,
  ask,
  card,
  deleteCard,
  editCard,
  openCard,
  openSeedBoard,
  seedBoard,
  stored,
} from "./helpers";

const message = (page: Page) => page.getByRole("status").filter({ hasText: "Card deleted" });
const undo = (page: Page) => message(page).getByRole("button", { name: "Undo", exact: true });
const DAY = "2026-12-30";

/** card-1 and card-4 have a date and details of two lines, in the order of the board. */
const open = async (page: Page) => {
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  await openSeedBoard(page);
  const board = structuredClone(seedBoard);
  for (const id of ["card-1", "card-4", "card-5"]) {
    Object.assign(board.cards[id], { details: "One\nTwo", dueDate: DAY });
  }
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await expect(card(page, "card-1")).toBeVisible();
  return board;
};

const show = async (page: Page, view: string) => {
  if (view !== "Board") {
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await page.getByRole("button", { name: view, exact: true }).click();
  }
};

const cardOrder = (page: Page) =>
  page
    .locator('[data-testid^="card-"]')
    .evaluateAll((all) => all.map((item) => item.getAttribute("data-testid")));

for (const view of ["Board", "Columns", "List"]) {
  test(`${view}: Undo puts a deleted card back in its place`, async ({ page }) => {
    const board = await open(page);
    await show(page, view);
    const before = await cardOrder(page);
    for (const id of ["card-1", "card-4", "card-2"]) {
      await deleteCard(page, id);
      await expect(card(page, id)).toHaveCount(0);
      await expect.poll(async () => (await stored(page)).cards[id]).toBeUndefined();
      await undo(page).click();
      await expect(card(page, id)).toBeVisible();
      await expect(message(page)).toHaveCount(0);
      expect(await cardOrder(page)).toEqual(before);
      expect(await stored(page)).toEqual(board);
    }
  });
}

test("the message stays for 10 seconds, and the card is gone after it", async ({ page }) => {
  await open(page);
  await deleteCard(page, "card-1");
  await expect(message(page)).toBeVisible();
  await page.clock.runFor(9_000);
  await expect(message(page)).toBeVisible();
  await page.clock.runFor(1_500);
  await expect(message(page)).toHaveCount(0);
  expect((await stored(page)).cards["card-1"]).toBeUndefined();
});

test("a second deleted card gets its own 10 seconds", async ({ page }) => {
  const board = await open(page);
  await deleteCard(page, "card-1");
  await page.clock.runFor(8_000);
  await deleteCard(page, "card-2");
  await page.clock.runFor(8_000);
  await undo(page).click();
  await expect(card(page, "card-2")).toBeVisible();
  delete board.cards["card-1"];
  board.columns[0].cardIds = ["card-2"];
  expect(await stored(page)).toEqual(board);
});

test("Undo also works before the deletion is saved", async ({ page }) => {
  const board = await open(page);
  await page.route("**/api/boards/1", async (route) => {
    if (route.request().method() === "PUT") {
      await new Promise((done) => setTimeout(done, 1_000));
    }
    await route.continue();
  });
  await deleteCard(page, "card-1");
  await undo(page).click();
  await expect(card(page, "card-1")).toBeVisible();
  expect(await stored(page)).toEqual(board);
});

test("Undo keeps what I changed since", async ({ page }) => {
  const board = await open(page);
  await deleteCard(page, "card-1");
  await editCard(page, "card-2", { Title: "Changed since" });
  await undo(page).click();
  await expect(card(page, "card-1")).toBeVisible();
  board.cards["card-2"].title = "Changed since";
  expect(await stored(page)).toEqual(board);
});

test("Undo changes nothing if the board changed somewhere else, and says so", async ({ page }) => {
  await open(page);
  await deleteCard(page, "card-1");
  await expect.poll(async () => (await stored(page)).cards["card-1"]).toBeUndefined();
  const other = await stored(page);
  other.cards["card-2"].title = "From somewhere else";
  expect((await page.request.put("/api/boards/1", { data: other })).ok()).toBeTruthy();
  await undo(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "could not be undone" })).toContainText(
    "The board may have changed somewhere else. The board has been reloaded."
  );
  await expect(card(page, "card-2")).toContainText("From somewhere else");
  await expect(message(page)).toHaveCount(0);
  expect(await stored(page)).toEqual(other);
});

test("a deletion that is not saved has no Undo, as the card is back", async ({ page }) => {
  const board = await open(page);
  await page.route("**/api/boards/1", (route) =>
    route.request().method() === "PUT" ? route.fulfill({ status: 500 }) : route.continue()
  );
  await deleteCard(page, "card-1");
  await expect(page.getByText("Your change could not be saved.")).toBeVisible();
  await expect(card(page, "card-1")).toBeVisible();
  await expect(message(page)).toHaveCount(0);
  expect(await stored(page)).toEqual(board);
});

test("Undo and Undo AI change each bring back only their own change", async ({ page }) => {
  const board = await open(page);
  await deleteCard(page, "card-1");
  await aiChanges(page, (next) => {
    next.cards["card-2"].title = "By the AI";
  });
  await ask(page, "Change it");
  const undoAi = page.getByRole("button", { name: "Undo AI change" });
  await expect(undoAi).toBeVisible();
  await expect(undo(page)).toBeVisible();
  await undoAi.click();
  await expect(card(page, "card-2")).not.toContainText("By the AI");
  await expect(card(page, "card-1")).toHaveCount(0);
  await undo(page).click();
  await expect(card(page, "card-1")).toBeVisible();
  expect(await stored(page)).toEqual(board);
});

test("Undo after a change by the AI keeps that change", async ({ page }) => {
  const board = await open(page);
  await deleteCard(page, "card-1");
  await aiChanges(page, (next) => {
    next.cards["card-2"].title = "By the AI";
  });
  await ask(page, "Change it");
  await expect(page.getByRole("button", { name: "Undo AI change" })).toBeVisible();
  await undo(page).click();
  await expect(card(page, "card-1")).toBeVisible();
  // It would take the card away again.
  await expect(page.getByRole("button", { name: "Undo AI change" })).toHaveCount(0);
  board.cards["card-2"].title = "By the AI";
  expect(await stored(page)).toEqual(board);
});

test("Undo closes an open plan and keeps its accepted date", async ({ page }) => {
  const board = await open(page);
  await show(page, "Columns");
  await page.route("**/api/boards/1/plan", (route) =>
    route.fulfill({
      json: {
        problems: null,
        proposals: [{ cardId: "card-2", day: DAY, reason: "It helps.", size: "small" }],
        planned: [],
        days: [{ day: DAY, minutes: 160 }],
      },
    })
  );
  await deleteCard(page, "card-1");
  await page.getByRole("button", { name: "Plan my week" }).click();
  await page.getByTestId("proposal-card-2").getByRole("button", { name: "Accept" }).click();
  await expect(page.getByRole("button", { name: "Undo plan" })).toBeVisible();
  await undo(page).click();
  await expect(card(page, "card-1")).toBeVisible();
  await expect(page.getByTestId("proposal-card-2")).toHaveCount(0);
  // It would take the card away again.
  await expect(page.getByRole("button", { name: "Undo plan" })).toHaveCount(0);
  board.cards["card-2"].dueDate = DAY;
  expect(await stored(page)).toEqual(board);
});

test("the keyboard reaches Undo at once, and then the card", async ({ page }) => {
  const board = await open(page);
  const panel = await openCard(page, "card-1");
  await panel.getByRole("button", { name: "Delete" }).press("Enter");
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(card(page, "card-1").getByRole("button")).toBeFocused();
  expect(await stored(page)).toEqual(board);
});

test.describe("on a phone", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor } = devices["iPhone 15"];
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor });

  for (const view of ["Board", "Columns", "List"]) {
    test(`${view}: a tap on Undo puts the card back`, async ({ page }) => {
      const board = await open(page);
      await show(page, view);
      await card(page, "card-4").tap();
      await page.getByRole("dialog").getByRole("button", { name: "Delete" }).tap();
      await expect(card(page, "card-4")).toHaveCount(0);
      await expect(message(page)).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
      await undo(page).tap();
      await expect(card(page, "card-4")).toBeVisible();
      expect(await stored(page)).toEqual(board);
    });
  }
});
