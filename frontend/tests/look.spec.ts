import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { card, invented, openSeedBoard, seedBoard, showTasks, task, tasks } from "./helpers";

/** Every different look of the cards whose test id starts with this. */
const looks = (page: Page, prefix: string) =>
  page.locator(`[data-testid^="${prefix}"]`).evaluateAll((cards) => {
    const all = cards.map((card) => {
      const heading = card.querySelector("h4")!;
      const title = getComputedStyle(heading);
      const box = getComputedStyle(card);
      return JSON.stringify({
        font: title.fontFamily,
        size: title.fontSize,
        weight: title.fontWeight,
        lineHeight: title.lineHeight,
        color: title.color,
        fromTop: heading.getBoundingClientRect().top - card.getBoundingClientRect().top,
        fromSides: card.clientWidth - heading.clientWidth,
        background: box.backgroundColor,
        padding: box.padding,
        corners: box.borderRadius,
      });
    });
    return [...new Set(all)].map((look) => JSON.parse(look));
  });

test("Linear cards look like the user's own, except for the edge", async ({ page }) => {
  await openSeedBoard(page);
  const titles = [];
  for (const view of ["Board", "Week"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    await expect(page.locator(`section[aria-label="${view}"]`)).toBeVisible();
    await expect(tasks(page).first()).toBeVisible();
    const own = await looks(page, "card-");
    expect(own).toHaveLength(1);
    expect(await looks(page, "task-")).toEqual(own);
    titles.push([own[0].font, own[0].size, own[0].weight]);
  }
  // The same in both views.
  expect(titles[1]).toEqual(titles[0]);
  await expect(tasks(page).first()).toHaveCSS("border-style", "dashed");
  await expect(page.getByTestId("card-card-1")).toHaveCSS("border-style", "solid");
});

const LONG =
  "A very long title that goes on and on, so that it can never fit on two or three lines of a card, whatever its width";

/** A card and a Linear task with a long title, on the board or in the week. */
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
  item.locator("h4").evaluate((title) => ({
    shown: Math.round(title.clientHeight / parseFloat(getComputedStyle(title).lineHeight)),
    isCut: title.scrollHeight > title.clientHeight,
  }));

const buttons = (item: Locator) => [
  item.getByRole("button", { name: /^Edit/ }),
  item.getByRole("button", { name: /^Delete/ }),
];

/** Whether the buttons can be seen: they are there all the time, but see-through. */
const opacity = (button: Locator) =>
  button.evaluate((element) => getComputedStyle(element.parentElement!).opacity);

for (const [view, lines] of [["Board", 2], ["Week", 3]] as const) {
  test(`${view}: long titles are cut, and the keyboard shows them in full`, async ({ page }) => {
    await openLongTitles(page);
    await page.getByRole("button", { name: view, exact: true }).click();
    for (const item of [card(page, "card-1"), task(page, "LONG")]) {
      expect(await titleLines(item)).toEqual({ shown: lines, isCut: true });
      // Screen readers get the whole title, and a mouse gets it on hover.
      await expect(item.getByRole("heading", { name: LONG, exact: true })).toBeVisible();
      await expect(item).toHaveAttribute("title", new RegExp(`^${LONG}`));
      for (let presses = 0; presses < 60; presses += 1) {
        await page.keyboard.press("Tab");
        if (await item.evaluate((element) => element.contains(document.activeElement))) {
          break;
        }
      }
      expect((await titleLines(item)).isCut).toBe(false);
    }
  });
}

test("edit and delete show on hover and with the keyboard, and move nothing", async ({ page }) => {
  await openSeedBoard(page);
  const item = card(page, "card-1");
  const [edit, remove] = buttons(item);
  const before = await item.boundingBox();
  await expect.poll(() => opacity(edit)).toBe("0");
  await item.hover();
  await expect.poll(() => opacity(edit)).toBe("1");
  expect(await item.boundingBox()).toEqual(before);

  await page.mouse.move(0, 0);
  await expect.poll(() => opacity(edit)).toBe("0");
  await item.focus();
  await page.keyboard.press("Tab");
  await expect(edit).toBeFocused();
  await expect.poll(() => opacity(edit)).toBe("1");
  await page.keyboard.press("Tab");
  await expect(remove).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(item.getByLabel("Title")).toBeVisible();
});

test("all cards of a column have the same width, with a scrollbar or without", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSeedBoard(page);
  await expect(tasks(page).first()).toBeVisible();
  const widths = await page.locator('[data-testid^="column-"]').evaluateAll((columns) =>
    columns.map((column) =>
      [...column.querySelectorAll("article")].map((item) => item.getBoundingClientRect().width)
    )
  );
  // Backlog is long and scrolls, the other columns do not.
  expect(widths.flat().length).toBeGreaterThan(15);
  for (const width of widths.flat()) {
    expect(width).toBeCloseTo(widths[0][0], 1);
  }
});

test.describe("on a phone", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor } = devices["iPhone 15"];
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor });

  test("a tap shows the full title and details, and another tap cuts them", async ({ page }) => {
    await openLongTitles(page);
    for (const item of [card(page, "card-1"), task(page, "LONG")]) {
      expect(await titleLines(item)).toEqual({ shown: 2, isCut: true });
      await item.locator("h4").tap();
      expect((await titleLines(item)).isCut).toBe(false);
      await item.locator("h4").tap();
      expect(await titleLines(item)).toEqual({ shown: 2, isCut: true });
    }
  });

  test("edit and delete always show, large and apart, and cover no text", async ({ page }) => {
    await openLongTitles(page);
    for (const item of [card(page, "card-1"), card(page, "card-3")]) {
      const [edit, remove] = buttons(item);
      expect(await opacity(edit)).toBe("1");
      const [left, right] = [(await edit.boundingBox())!, (await remove.boundingBox())!];
      for (const { width, height } of [left, right]) {
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(40);
      }
      expect(right.x - left.x - left.width).toBeGreaterThanOrEqual(8);
      const text = (await item.locator("p").boundingBox())!;
      // The icons start 12 pixels inside their buttons.
      expect(text.y + text.height).toBeLessThanOrEqual(left.y + 12);
    }
    await buttons(card(page, "card-3"))[0].tap();
    await expect(card(page, "card-3").getByLabel("Title")).toBeVisible();
  });
});
