import { devices, expect, test, type Page } from "@playwright/test";
import type { BoardData } from "../src/lib/kanban";
import { card, column, openCard, openSeedBoard, RED, seedBoard, stored } from "./helpers";

const panel = (page: Page) => page.getByRole("dialog", { name: "Card details" });
const week = (page: Page, place: string) => page.getByTestId(`week-${place}`);
const openWeek = (page: Page) =>
  page.getByRole("button", { name: "Week", exact: true }).click();

/** The demo board after card-1 went to the end of the user's own cards in a column. */
const moved = (columnId: string): BoardData => {
  const board: BoardData = structuredClone(seedBoard);
  board.columns[0].cardIds = board.columns[0].cardIds.filter((id) => id !== "card-1");
  board.columns.find(({ id }) => id === columnId)!.cardIds.push("card-1");
  return board;
};

/** Reach a card with the keyboard only. */
const tabTo = async (page: Page, id: string) => {
  for (let presses = 0; presses < 60; presses += 1) {
    await page.keyboard.press("Tab");
    if (await card(page, id).evaluate((item) => item.contains(document.activeElement))) {
      return;
    }
  }
  throw new Error("The keyboard does not reach the card.");
};

test.beforeEach(({ page }) => openSeedBoard(page));

test("a click shows all of a card, and three ways close it", async ({ page }) => {
  await openCard(page, "card-1");
  const { title, details } = seedBoard.cards["card-1"];
  await expect(panel(page).getByRole("heading", { name: title })).toBeVisible();
  await expect(panel(page).getByText(details)).toBeVisible();
  await expect(panel(page).getByLabel("Date", { exact: true })).toHaveValue("");
  await expect(panel(page).getByLabel("Column")).toHaveValue("col-backlog");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await openCard(page, "card-1");
  await panel(page).getByRole("button", { name: "Close" }).click();
  await expect(panel(page)).toHaveCount(0);
  await openCard(page, "card-1");
  await page.mouse.click(300, 600);
  await expect(panel(page)).toHaveCount(0);
  expect(await stored(page)).toEqual(seedBoard);
});

test("the cards have no buttons of their own", async ({ page }) => {
  await expect(card(page, "card-1")).toBeVisible();
  await expect(card(page, "card-1").getByRole("button")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^(Edit|Delete)/ })).toHaveCount(0);
});

test("the column menu moves the card to the end of my own cards there", async ({ page }) => {
  await openCard(page, "card-1");
  await panel(page).getByLabel("Column").selectOption("Review");
  await expect.poll(() => stored(page)).toEqual(moved("col-review"));
  await expect(panel(page).getByLabel("Column")).toHaveValue("col-review");
  await page.keyboard.press("Escape");
  // Below my other card and above the Linear tasks.
  const inReview = column(page, "col-review").locator("article");
  await expect(inReview.nth(1)).toHaveAttribute("data-testid", "card-card-1");
  await expect(inReview).toHaveCount(4);
});

test("the keyboard opens a card, moves it, and comes back to it", async ({ page }) => {
  await expect(card(page, "card-1")).toBeVisible();
  await tabTo(page, "card-1");
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  const menu = panel(page).getByLabel("Column");
  for (let presses = 0; presses < 10; presses += 1) {
    await page.keyboard.press("Tab");
    if (await menu.evaluate((item) => item === document.activeElement)) {
      break;
    }
  }
  await expect(menu).toBeFocused();
  // Typing in a closed menu chooses, in each engine and on each system.
  await page.keyboard.type("Done");
  if ((await menu.inputValue()) !== "col-done") {
    await page.keyboard.press("Enter");
  }
  await expect(menu).toHaveValue("col-done");
  await expect.poll(() => stored(page)).toEqual(moved("col-done"));
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(card(page, "card-1").getByRole("button")).toBeFocused();
});

test("the keyboard edits and deletes a card, and Escape leaves only the form", async ({ page }) => {
  await expect(card(page, "card-1")).toBeVisible();
  await tabTo(page, "card-1");
  await page.keyboard.press("Enter");
  await panel(page).getByRole("button", { name: "Edit" }).press("Enter");
  await expect(panel(page).getByLabel("Title")).toBeFocused();
  await page.keyboard.type(" not kept");
  await page.keyboard.press("Escape");
  await expect(panel(page).getByLabel("Title")).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  expect(await stored(page)).toEqual(seedBoard);

  await panel(page).getByRole("button", { name: "Edit" }).press("Enter");
  await panel(page).getByLabel("Title").fill("By keyboard");
  await page.keyboard.press("Enter");
  await expect(panel(page).getByRole("heading", { name: "By keyboard" })).toBeVisible();
  await panel(page).getByRole("button", { name: "Delete" }).press("Enter");
  await expect(panel(page)).toHaveCount(0);
  await expect.poll(async () => (await stored(page)).cards["card-1"]).toBeUndefined();
});

test("in the week, the date and the column do what dragging does", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-30T10:00:00"));
  await page.reload();
  await openWeek(page);
  const board: BoardData = structuredClone(seedBoard);
  await week(page, "none").getByTestId("card-card-1").click();
  const date = panel(page).getByLabel("Date", { exact: true });
  await date.fill("2027-01-02");
  await expect(week(page, "2027-01-02").getByTestId("card-card-1")).toBeVisible();
  board.cards["card-1"].dueDate = "2027-01-02";
  await expect.poll(() => stored(page)).toEqual(board);

  await date.fill("2026-12-29");
  await expect(week(page, "late").getByTestId("card-card-1")).toBeVisible();
  await expect(panel(page).getByText("Late", { exact: true })).toHaveCSS("color", RED);

  // Done is never late, so the card goes to its day.
  await panel(page).getByLabel("Column").selectOption("Done");
  await expect(week(page, "2026-12-29").getByTestId("card-card-1")).toBeVisible();
  await expect(week(page, "late").getByTestId("card-card-1")).toHaveCount(0);
  await panel(page).getByLabel("Column").selectOption("Backlog");

  await panel(page).getByRole("button", { name: "Remove date" }).click();
  await expect(week(page, "none").getByTestId("card-card-1")).toBeVisible();
  delete board.cards["card-1"].dueDate;
  const order = board.columns[0].cardIds.filter((id) => id !== "card-1");
  board.columns[0].cardIds = [...order, "card-1"];
  await expect.poll(() => stored(page)).toEqual(board);
});

test("a change that cannot be saved is said in the panel", async ({ page }) => {
  await openCard(page, "card-1");
  await page.route("**/api/boards/1", (route) =>
    route.request().method() === "PUT" ? route.fulfill({ status: 500 }) : route.continue()
  );
  await panel(page).getByLabel("Column").selectOption("Review");
  await expect(panel(page).getByRole("alert")).toContainText("could not be saved");
  await expect(panel(page).getByLabel("Column")).toHaveValue("col-backlog");
});

test.describe("on a phone", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor } = devices["iPhone 15"];
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor });

  test("a tap opens the card, and the menu marks it as done from the week", async ({ page }) => {
    await openWeek(page);
    await card(page, "card-1").tap();
    await expect(panel(page)).toBeVisible();
    for (const control of [
      panel(page).getByLabel("Date", { exact: true }),
      panel(page).getByLabel("Column"),
      panel(page).getByRole("button", { name: "Edit" }),
      panel(page).getByRole("button", { name: "Delete" }),
      panel(page).getByRole("button", { name: "Close" }),
    ]) {
      await expect(control).toBeInViewport({ ratio: 1 });
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(36);
    }
    await panel(page).getByLabel("Column").selectOption("Done");
    await expect.poll(() => stored(page)).toEqual(moved("col-done"));
    await panel(page).getByRole("button", { name: "Close" }).tap();
    await expect(panel(page)).toHaveCount(0);
  });

  test("a tap edits and deletes a card", async ({ page }) => {
    await card(page, "card-3").tap();
    await panel(page).getByRole("button", { name: "Edit" }).tap();
    await panel(page).getByLabel("Title").fill("By phone");
    await panel(page).getByRole("button", { name: "Save" }).tap();
    await expect(panel(page).getByRole("heading", { name: "By phone" })).toBeVisible();
    await panel(page).getByRole("button", { name: "Delete" }).tap();
    await expect(panel(page)).toHaveCount(0);
    await expect(card(page, "card-3")).toHaveCount(0);
  });
});
