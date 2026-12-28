import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { aiChanges, ask, card, column, invented, openSeedBoard, seedBoard, showTasks, task, tasks } from "./helpers";

/** Every different look of the titles whose test id starts with this. */
const looks = (page: Page, prefix: string) =>
  page.locator(`[data-testid^="${prefix}"] :is(button, a)`).evaluateAll((titles) => {
    const all = titles.map((item) => {
      const { fontFamily, fontSize, fontWeight, lineHeight, color } = getComputedStyle(item);
      return JSON.stringify({ fontFamily, fontSize, fontWeight, lineHeight, color });
    });
    return [...new Set(all)];
  });

test("Linear titles look like the user's own, the same in both views", async ({ page }) => {
  await openSeedBoard(page);
  const all = [];
  for (const view of ["Board", "Week"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    await expect(page.locator(`section[aria-label="${view}"]`)).toBeVisible();
    await expect(tasks(page).first()).toBeVisible();
    all.push(...(await looks(page, "card-")), ...(await looks(page, "task-")));
  }
  expect(all).toHaveLength(4);
  expect(new Set(all).size).toBe(1);
});

const LONG =
  "A very long title that goes on and on, so that it can never fit on two or three lines of a card, whatever its width";

/** A card and a Linear task with a long title. */
const openLongTitles = async (page: Page) => {
  await showTasks(page, () => [invented({ identifier: "LONG", title: LONG })]);
  await openSeedBoard(page);
  const board = structuredClone(seedBoard);
  Object.assign(board.cards["card-1"], { title: LONG, details: `${LONG}. ${LONG}` });
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await expect(task(page, "LONG")).toBeVisible();
};

/** How many lines of the title show, and whether some are cut off. */
const titleLines = (item: Locator) =>
  item.locator("h4 span").evaluate((title) => ({
    shown: Math.round(title.clientHeight / parseFloat(getComputedStyle(title).lineHeight)),
    isCut: title.scrollHeight > title.clientHeight,
  }));

const tabTo = async (page: Page, item: Locator) => {
  for (let presses = 0; presses < 60; presses += 1) {
    await page.keyboard.press("Tab");
    if (await item.evaluate((element) => element.contains(document.activeElement))) {
      return;
    }
  }
  throw new Error("The keyboard does not reach it.");
};

for (const view of ["Board", "Week"]) {
  test(`${view}: long titles are cut after 2 lines, and can be read in full`, async ({ page }) => {
    await openLongTitles(page);
    await page.getByRole("button", { name: view, exact: true }).click();
    for (const item of [card(page, "card-1"), task(page, "LONG")]) {
      expect(await titleLines(item)).toEqual({ shown: 2, isCut: true });
      // Screen readers get the whole title, and a mouse gets it on hover.
      await expect(item.getByRole("heading", { name: LONG, exact: true })).toBeVisible();
      await expect(item.locator("h4 > *")).toHaveAttribute("title", new RegExp(`^${LONG}`));
    }
    await tabTo(page, card(page, "card-1"));
    await page.keyboard.press("Enter");
    const panel = page.getByRole("dialog", { name: "Card details" });
    await expect(panel.getByText(LONG, { exact: true })).toBeVisible();
    await expect(panel.getByText(`${LONG}. ${LONG}`, { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await tabTo(page, task(page, "LONG"));
    expect((await titleLines(task(page, "LONG"))).isCut).toBe(false);
  });
}

test("the margins are the same on both sides, and a long column moves nothing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSeedBoard(page);
  await expect(tasks(page).first()).toBeVisible();
  const places = () =>
    page.locator('[data-testid^="column-"]').evaluateAll((columns) =>
      columns.map((item) => {
        const { left, right } = item.getBoundingClientRect();
        return [left, right];
      })
    );
  const before = await places();
  expect(before[0][0]).toBe(32);
  expect(before[4][1]).toBe(1440 - 32);
  const board = structuredClone(seedBoard);
  for (let n = 1; n <= 30; n++) {
    board.cards[`card-x${n}`] = { id: `card-x${n}`, title: `Extra ${n}`, details: "" };
    board.columns[1].cardIds.push(`card-x${n}`);
  }
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await expect(card(page, "card-x30")).toBeAttached();
  await expect(tasks(page).first()).toBeVisible();
  expect(await places()).toEqual(before);
});

for (const width of [1720, 1440]) {
  test(`the top bar of the week is one line at ${width} pixels, with Undo too`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openSeedBoard(page);
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await expect(page.getByRole("group", { name: "Week as" })).toBeVisible();
    const height = async () => (await page.locator("header").boundingBox())!.height;
    expect(await height()).toBe(64);
    await aiChanges(page, (board) => {
      board.cards["card-1"].title = "Changed";
    });
    await ask(page, "Change it");
    await expect(page.getByRole("button", { name: "Undo AI change" })).toBeVisible();
    expect(await height()).toBe(64);
  });
}

for (const width of [1720, 1440, 1024]) {
  test(`the top bar is one line at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openSeedBoard(page);
    await expect(column(page, "col-backlog")).toBeVisible();
    expect((await page.locator("header").boundingBox())!.height).toBe(64);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByLabel("Search cards")).toBeFocused();
    expect((await page.locator("header").boundingBox())!.height).toBe(64);
    // An empty search closes by itself, and Escape empties it.
    await page.getByLabel("Search cards").fill("layout");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Search", exact: true })).toBeFocused();
    await expect(page.locator('[data-testid^="card-"]')).toHaveCount(8);
  });
}

test.describe("on a phone", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor } = devices["iPhone 15"];
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor });

  test("a tap on a button works while the search is open", async ({ page }) => {
    await openSeedBoard(page);
    await page.getByRole("button", { name: "Search", exact: true }).tap();
    await expect(page.getByLabel("Search cards")).toBeFocused();
    await page.getByRole("button", { name: "Ask the AI" }).tap();
    await expect(page.getByLabel("Message", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Search cards")).toHaveCount(0);
  });

  test("a tap shows the full title and details", async ({ page }) => {
    await openLongTitles(page);
    await card(page, "card-1").tap();
    const panel = page.getByRole("dialog", { name: "Card details" });
    await expect(panel.getByText(LONG, { exact: true })).toBeVisible();
    await expect(panel.getByText(`${LONG}. ${LONG}`, { exact: true })).toBeVisible();
    expect(await panel.boundingBox()).toMatchObject({ x: 0, y: 0, width: viewport.width });
  });
});
