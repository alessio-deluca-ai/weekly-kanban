import { expect, test, type Page } from "@playwright/test";
import { card, column, drag, openSeedBoard, saveThenReload, seedBoard } from "./helpers";

test.beforeEach(({ page }) => openSeedBoard(page));

test("loads the kanban board", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "My board" })).toBeVisible();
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

test("columns fill a wide screen, and a long one scrolls by itself", async ({
  page,
}) => {
  const board = structuredClone(seedBoard);
  for (let n = 1; n <= 30; n++) {
    const id = `card-extra-${n}`;
    board.cards[id] = { id, title: `Extra ${n}`, details: "" };
    board.columns[0].cardIds.push(id);
  }
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.reload();
  await page.getByRole("button", { name: "Hide AI assistant" }).click();

  const first = await column(page, "col-backlog").boundingBox();
  const last = await column(page, "col-done").boundingBox();
  expect(first?.x).toBe(16);
  expect(last && last.x + last.width).toBe(1920 - 16);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight)
  ).toBe(1080);

  await expect(
    column(page, "col-backlog").getByRole("button", { name: "Add a card" })
  ).toBeInViewport();
  const bottom = card(page, "card-extra-30");
  await expect(bottom).not.toBeInViewport();
  await bottom.scrollIntoViewIfNeeded();
  await drag(page, bottom, column(page, "col-review"));
  await expect(
    column(page, "col-review").getByTestId("card-card-extra-30")
  ).toBeVisible();
});

test("a card can be dragged to a column that is off screen", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await page.reload();
  const done = column(page, "col-done");
  await expect(card(page, "card-1")).toBeVisible();
  await expect(done).not.toBeInViewport();

  const start = await card(page, "card-1").boundingBox();
  if (!start) {
    throw new Error("Unable to resolve drag coordinates.");
  }
  await page.mouse.move(start.x + 20, start.y + 20);
  await page.mouse.down();
  // Holding a card at the edge scrolls the board sideways.
  await page.mouse.move(790, 300, { steps: 12 });
  await expect(done).toBeInViewport({ ratio: 0.9 });
  const end = await done.boundingBox();
  if (!end) {
    throw new Error("Unable to resolve drag coordinates.");
  }
  await page.mouse.move(end.x + end.width / 2, 300, { steps: 5 });
  await page.mouse.up();
  await expect(done.getByTestId("card-card-1")).toBeVisible();
});

test.describe("in a tall window", () => {
  test.use({ viewport: { width: 1440, height: 1200 } });

  const dropInDiscovery = async (page: Page, height: number) => {
    const discovery = column(page, "col-discovery");
    const start = await card(page, "card-1").boundingBox();
    const end = await discovery.boundingBox();
    if (!start || !end) {
      throw new Error("Unable to resolve drag coordinates.");
    }
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + end.height * height, {
      steps: 12,
    });
    await page.mouse.up();
    await expect(discovery.getByTestId("card-card-1")).toBeVisible();
  };

  for (const [part, height] of [
    ["upper", 0.2],
    ["middle", 0.5],
    ["lower", 0.8],
  ] as const) {
    test(`a card lands in the ${part} part of an empty column`, async ({ page }) => {
      await card(page, "card-3").getByRole("button", { name: /^delete/i }).click();
      await expect(
        column(page, "col-discovery").getByText("Drop a card here")
      ).toBeVisible();
      await dropInDiscovery(page, height);
    });
  }

  test("a card lands below the cards of a short column next to a long one", async ({
    page,
  }) => {
    const board = structuredClone(seedBoard);
    for (let n = 1; n <= 12; n++) {
      const id = `card-extra-${n}`;
      board.cards[id] = { id, title: `Extra ${n}`, details: "" };
      board.columns[2].cardIds.push(id);
    }
    const saved = await page.request.put("/api/boards/1", { data: board });
    expect(saved.ok()).toBeTruthy();
    await page.reload();
    await expect(card(page, "card-extra-12")).toBeVisible();
    await dropInDiscovery(page, 0.7);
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
