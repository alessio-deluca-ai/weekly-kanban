import { expect, test, type Page } from "@playwright/test";
import { card, column, drag, openSeedBoard, saveThenReload } from "./helpers";

test.beforeEach(({ page }) => openSeedBoard(page));

test("loads the kanban board", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
  await expect(page.locator('[data-testid^="card-"]')).toHaveCount(8);
});

test("adds a card", async ({ page }) => {
  const backlog = column(page, "col-backlog");
  await saveThenReload(page, async () => {
    await backlog.getByRole("button", { name: /add a card/i }).click();
    await backlog.getByPlaceholder("Card title").fill("Playwright card");
    await backlog.getByPlaceholder("Details").fill("Added via e2e.");
    await backlog.getByRole("button", { name: "Add card", exact: true }).click();
  });
  await expect(backlog.getByText("Playwright card")).toBeVisible();
  await expect(backlog.getByText("Added via e2e.")).toBeVisible();
});

test("edits a card", async ({ page }) => {
  await saveThenReload(page, async () => {
    await card(page, "card-1").getByRole("button", { name: /^edit/i }).click();
    await card(page, "card-1").getByLabel("Title").fill("Edited title");
    await card(page, "card-1").getByLabel("Details").fill("Edited details");
    await card(page, "card-1").getByRole("button", { name: "Save" }).click();
  });
  await expect(card(page, "card-1").getByText("Edited title")).toBeVisible();
  await expect(card(page, "card-1").getByText("Edited details")).toBeVisible();
});

test("moves a card between columns", async ({ page }) => {
  const review = column(page, "col-review");
  await expect(card(page, "card-1")).toBeVisible();
  await saveThenReload(page, () => drag(page, card(page, "card-1"), review));
  await expect(review.getByTestId("card-card-1")).toBeVisible();
  await expect(page.locator('[data-testid^="card-"]')).toHaveCount(8);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  const touchDrag = async (page: Page, pressMs: number) => {
    await card(page, "card-1").scrollIntoViewIfNeeded();
    const start = await card(page, "card-1").boundingBox();
    const end = await card(page, "card-2").boundingBox();
    if (!start || !end) {
      throw new Error("Unable to resolve drag coordinates.");
    }
    const x = start.x + start.width / 2;
    const from = start.y + 20;
    const to = end.y + 20;
    const session = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove", y: number) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x, y }] });

    await touch("touchStart", from);
    await page.waitForTimeout(pressMs);
    for (let step = 1; step <= 12; step++) {
      await touch("touchMove", from + ((to - from) * step) / 12);
    }
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  };
  const backlogCards = (page: Page) =>
    column(page, "col-backlog").locator('[data-testid^="card-"]');

  test("press and drag moves a card", async ({ page }) => {
    await expect(backlogCards(page).first()).toContainText("Align roadmap themes");
    await saveThenReload(page, () => touchDrag(page, 400));
    await expect(backlogCards(page).first()).not.toContainText(
      "Align roadmap themes"
    );
  });

  test("a swipe does not move a card", async ({ page }) => {
    await expect(card(page, "card-1")).toBeVisible();
    await touchDrag(page, 0);
    await page.waitForTimeout(500);
    await expect(backlogCards(page).first()).toContainText("Align roadmap themes");
  });
});

test("renames a column", async ({ page }) => {
  const title = column(page, "col-backlog").getByLabel("Column title");
  await saveThenReload(page, async () => {
    await title.fill("Ideas");
    await title.press("Enter");
  });
  await expect(title).toHaveValue("Ideas");
});

test("deletes a card", async ({ page }) => {
  await saveThenReload(page, () =>
    card(page, "card-1").getByRole("button", { name: /^delete/i }).click()
  );
  await expect(card(page, "card-2")).toBeVisible();
  await expect(card(page, "card-1")).toHaveCount(0);
});

test("dragging in the edit fields does not move the card", async ({ page }) => {
  const editing = card(page, "card-1");
  await editing.getByRole("button", { name: /^edit/i }).click();
  for (const label of ["Title", "Details"]) {
    await drag(page, editing.getByLabel(label), column(page, "col-review"));
    await expect(editing.getByLabel(label)).toBeVisible();
    await expect(
      column(page, "col-backlog").getByTestId("card-card-1")
    ).toBeVisible();
  }

  await editing.getByRole("button", { name: "Cancel" }).click();
  await drag(page, editing, column(page, "col-review"));
  await expect(
    column(page, "col-review").getByTestId("card-card-1")
  ).toBeVisible();
});
