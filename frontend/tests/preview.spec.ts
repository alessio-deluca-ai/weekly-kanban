import { expect, test, type Locator, type Page } from "@playwright/test";
import { card, editCard, invented, openSeedBoard, seedBoard, showTasks, task } from "./helpers";

const DETAILS = "First line\nSecond line, which goes on and on, so that it does not fit on any card";
const LONG = "A long title that needs all of the width there is, and more. ".repeat(6).trim();
const DAY = "2026-12-30";

const preview = (item: Locator) => item.getByTestId("preview");
const show = (page: Page, view: string) =>
  page.getByRole("button", { name: view, exact: true }).click();
const textColor = (item: Locator) => item.evaluate((element) => getComputedStyle(element).color);

/** card-1 has details, card-2 only a blank, card-4 a long title as well. */
const open = async (page: Page) => {
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  await showTasks(page, () => [invented({ dueDate: DAY })]);
  await openSeedBoard(page);
  const board = structuredClone(seedBoard);
  Object.assign(board.cards["card-1"], { details: DETAILS, dueDate: DAY });
  Object.assign(board.cards["card-2"], { details: " \n ", dueDate: DAY });
  Object.assign(board.cards["card-4"], { title: LONG, details: DETAILS, dueDate: DAY });
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await expect(task(page, "TST-1")).toBeVisible();
};

for (const view of ["Board", "Week"]) {
  test(`${view}: one line of the details, lighter than the grey line, only on my cards`, async ({
    page,
  }) => {
    await open(page);
    await show(page, view);
    const line = preview(card(page, "card-1"));
    await expect(line).toHaveText(DETAILS.replace("\n", " "));
    const look = await line.evaluate((element) => ({
      height: element.clientHeight,
      isCut: element.scrollWidth > element.clientWidth,
      ending: getComputedStyle(element).textOverflow,
      // Kept line breaks would be shown.
      spaces: getComputedStyle(element).whiteSpaceCollapse || "collapse",
    }));
    expect(look).toMatchObject({ height: 16, ending: "ellipsis", spaces: "collapse" });
    if (view === "Board") {
      expect(look.isCut).toBe(true);
    }
    await expect(line).toHaveCSS("color", "rgb(189, 189, 189)");
    const place = view === "Board" ? /30 Dec/ : "Backlog";
    const grey = card(page, "card-1").getByText(place).last();
    expect(await textColor(grey)).toBe("rgb(154, 154, 154)");

    await expect(preview(card(page, "card-2"))).toHaveCount(0);
    await expect(preview(task(page, "TST-1"))).toHaveCount(0);
  });
}

test("a new description shows at once, and an empty one leaves no space", async ({ page }) => {
  await open(page);
  const height = async (id: string) => (await card(page, id).boundingBox())!.height;
  const before = await height("card-2");
  await editCard(page, "card-2", { Details: "Now with details" });
  await expect(preview(card(page, "card-2"))).toHaveText("Now with details");
  // The line of 16 and the space of 4 above it.
  expect(await height("card-2")).toBe(before + 20);
  await editCard(page, "card-2", { Details: "" });
  await expect(preview(card(page, "card-2"))).toHaveCount(0);
  expect(await height("card-2")).toBe(before);
});

test("in the list, the preview is after the title and never takes its space", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await show(page, "Week");
  await show(page, "List");
  const short = card(page, "card-1");
  const title = (await short.getByRole("button").boundingBox())!;
  const line = (await preview(short).boundingBox())!;
  expect(line.x).toBeGreaterThanOrEqual(title.x + title.width);
  expect(line.y).toBeGreaterThanOrEqual(title.y);
  expect(line.y + line.height).toBeLessThanOrEqual(title.y + title.height);

  // A title of any length is as large as without a preview, also if it nearly fits.
  const sizes = () =>
    card(page, "card-4")
      .getByRole("button")
      .evaluate((button) => {
        const text = button.querySelector("span")!;
        const full = text.textContent!;
        const other = button.closest("article")!.querySelector<HTMLElement>("[data-testid=preview]")!;
        const measure = () =>
          Array.from({ length: full.length }, (_, count) => {
            text.textContent = full.slice(0, count + 1);
            return button.getBoundingClientRect().height;
          });
        const withPreview = measure();
        other.style.display = "none";
        const without = measure();
        other.style.display = "";
        text.textContent = full;
        return { withPreview, without };
      });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const { withPreview, without } = await sizes();
    expect(withPreview).toEqual(without);
    expect(Math.max(...without)).toBeGreaterThan(20);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
