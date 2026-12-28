import { expect, test, type Locator, type Page } from "@playwright/test";
import type { BoardData } from "../src/lib/kanban";
import {
  card,
  column,
  deleteCard,
  drag,
  editCard,
  openCard,
  openSeedBoard,
  saveThenReload,
  seedBoard,
} from "./helpers";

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
  await backlog.getByRole("button", { name: "Playwright card" }).click();
  await expect(page.getByRole("dialog").getByText("Added via e2e.")).toBeVisible();
});

test("edits a card", async ({ page }) => {
  await saveThenReload(page, async () => {
    await editCard(page, "card-1", { Title: "Edited title", Details: "Edited details" });
  });
  await expect(card(page, "card-1").getByText("Edited title")).toBeVisible();
  await expect((await openCard(page, "card-1")).getByText("Edited details")).toBeVisible();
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

  type Touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number) => Promise<unknown>;

  /** One finger at x. Only Chromium can press the screen, so WebKit gets the events. */
  const toucher = async (page: Page, x: number): Promise<Touch> => {
    if (page.context().browser()?.browserType().name() === "chromium") {
      const session = await page.context().newCDPSession(page);
      return (type, y) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y }],
        });
    }
    const target = await page.getByTestId("card-card-1").elementHandle();
    return (type, y) =>
      target!.evaluate(
        (element, { type, x, y }) => {
          const event = new TouchEvent(type.toLowerCase(), { bubbles: true, cancelable: true });
          const points = type === "touchEnd" ? [] : [{ clientX: x, clientY: y }];
          Object.defineProperty(event, "touches", { value: points });
          Object.defineProperty(event, "changedTouches", { value: points });
          element.dispatchEvent(event);
        },
        { type, x, y }
      );
  };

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
    const touch = await toucher(page, x);

    await touch("touchStart", from);
    await page.waitForTimeout(pressMs);
    for (let step = 1; step <= 12; step++) {
      await touch("touchMove", from + ((to - from) * step) / 12);
    }
    await touch("touchEnd", to);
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

test("columns fill a wide screen, and a long one scrolls under its name", async ({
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
  await expect(card(page, "card-extra-1")).toBeVisible();

  const first = await column(page, "col-backlog").boundingBox();
  const last = await column(page, "col-done").boundingBox();
  expect(first?.x).toBe(32);
  expect(last && last.x + last.width).toBe(1920 - 32);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight)
  ).toBe(1080);

  const bottom = card(page, "card-extra-30");
  await expect(bottom).not.toBeInViewport();
  await column(page, "col-backlog").getByRole("button", { name: "Add a card" }).scrollIntoViewIfNeeded();
  await expect(bottom).toBeInViewport({ ratio: 1 });
  for (const id of ["col-backlog", "col-review"]) {
    await expect(column(page, id).getByLabel("Column title")).toBeInViewport({ ratio: 1 });
  }
  // The other columns are as tall as the long one, so they take a card down here too.
  const from = (await bottom.boundingBox())!;
  const to = (await column(page, "col-review").boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, from.y, { steps: 12 });
  await page.waitForTimeout(50);
  await page.mouse.up();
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
  // The column is taller than the window, so only its left and right edges can be in view.
  await expect
    .poll(async () => {
      const box = (await done.boundingBox())!;
      return box.x >= 0 && box.x + box.width <= 800;
    })
    .toBe(true);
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

  type Order = Record<string, string[]>;

  const cardOrder = (page: Page): Promise<Order> =>
    page.locator('[data-testid^="column-"]').evaluateAll((columns) =>
      Object.fromEntries(
        columns.map((element) => [
          element.getAttribute("data-testid")!.replace("column-", ""),
          [...element.querySelectorAll('[data-testid^="card-"]')].map((item) =>
            item.getAttribute("data-testid")!.replace("card-", "")
          ),
        ])
      )
    );

  /** Open the demo board with an empty Discovery column and a full In Progress one. */
  const openBoard = async (page: Page): Promise<Order> => {
    const board = structuredClone(seedBoard);
    board.columns[1].cardIds = [];
    delete board.cards["card-3"];
    for (let n = 1; n <= 12; n++) {
      const id = `card-extra-${n}`;
      board.cards[id] = { id, title: `Extra ${n}`, details: "" };
      board.columns[2].cardIds.push(id);
    }
    const saved = await page.request.put("/api/boards/1", { data: board });
    expect(saved.ok()).toBeTruthy();
    await page.reload();
    await expect(card(page, "card-extra-12")).toBeVisible();
    return cardOrder(page);
  };

  const box = async (locator: Locator) => {
    const found = await locator.boundingBox();
    if (!found) {
      throw new Error("Unable to resolve drag coordinates.");
    }
    return found;
  };

  /** Drag a card, held at a part of its height, until the mouse is at x, y. */
  const dropAt = async (
    page: Page,
    id: string,
    { x, y, grab = 0.5 }: { x: number; y: number; grab?: number }
  ) => {
    const start = await box(card(page, id));
    await page.mouse.move(start.x + start.width / 2, start.y + start.height * grab);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 12 });
    // As a hand does. A release at once counts where the mouse was just before.
    await page.waitForTimeout(50);
    await page.mouse.up();
  };

  /** The card is where it was dropped, every other card stayed, and a reload keeps it. */
  const expectMoved = async (
    page: Page,
    before: Order,
    id: string,
    columnId: string,
    index: number
  ) => {
    const expected = Object.fromEntries(
      Object.entries(before).map(([key, ids]) => [key, ids.filter((i) => i !== id)])
    );
    expected[columnId].splice(index, 0, id);
    const timeout = 3_000;
    await expect.poll(() => cardOrder(page), { timeout }).toEqual(expected);
    // The save runs in the background, so wait for it before the reload.
    await expect
      .poll(async () => {
        const response = await page.request.get("/api/boards/1");
        const { board }: { board: BoardData } = await response.json();
        return Object.fromEntries(board.columns.map((c) => [c.id, c.cardIds]));
      }, { timeout })
      .toEqual(expected);
    await page.reload();
    await expect.poll(() => cardOrder(page), { timeout }).toEqual(expected);
  };

  for (const [part, height] of [
    ["top", 0.1],
    ["middle", 0.5],
    ["bottom", 0.95],
  ] as const) {
    for (const id of ["card-1", "card-6", "card-extra-1"]) {
      test(`${id} lands at the ${part} of an empty column`, async ({ page }) => {
        const before = await openBoard(page);
        const end = await box(column(page, "col-discovery"));
        await dropAt(page, id, {
          x: end.x + end.width / 2,
          y: end.y + end.height * height,
        });
        await expectMoved(page, before, id, "col-discovery", 0);
      });
    }
  }

  // From two other columns, and from above and below in the same column.
  for (const id of ["card-1", "card-6", "card-extra-1", "card-extra-7"]) {
    for (const [held, grab] of [
      ["top", 0.2],
      ["middle", 0.5],
      ["bottom", 0.8],
    ] as const) {
      test(`${id}, held at its ${held}, lands between two cards of a full column`, async ({
        page,
      }) => {
        const before = await openBoard(page);
        const above = await box(card(page, "card-extra-4"));
        const below = await box(card(page, "card-extra-5"));
        await dropAt(page, id, {
          x: above.x + above.width / 2,
          y: (above.y + above.height + below.y) / 2,
          grab,
        });
        const others = before["col-progress"].filter((other) => other !== id);
        const index = others.indexOf("card-extra-5");
        await expectMoved(page, before, id, "col-progress", index);
      });
    }
  }

  test("a card lands below the cards of a short column next to a long one", async ({
    page,
  }) => {
    const before = await openBoard(page);
    const end = await box(column(page, "col-review"));
    await dropAt(page, "card-1", {
      x: end.x + end.width / 2,
      y: end.y + end.height * 0.7,
    });
    await expectMoved(page, before, "card-1", "col-review", 1);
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
  await saveThenReload(page, () => deleteCard(page, "card-1"));
  await expect(card(page, "card-2")).toBeVisible();
  await expect(card(page, "card-1")).toHaveCount(0);
});

test("dragging in the edit fields does not move the card", async ({ page }) => {
  const panel = await openCard(page, "card-1");
  await panel.getByRole("button", { name: "Edit" }).click();
  const isInPlace = () =>
    expect(column(page, "col-backlog").getByTestId("card-card-1")).toBeVisible();
  for (const label of ["Title", "Details"]) {
    await drag(page, panel.getByLabel(label), column(page, "col-review"));
    await expect(panel.getByLabel(label)).toBeVisible();
    await isInPlace();
  }

  await panel.getByRole("button", { name: "Cancel" }).click();
  await panel.getByRole("button", { name: "Close" }).click();
  await drag(page, card(page, "card-1"), column(page, "col-review"));
  await expect(
    column(page, "col-review").getByTestId("card-card-1")
  ).toBeVisible();
  // A drop is not a click.
  await expect(panel).toHaveCount(0);
});

test("a line shows where a card will land, only while it is dragged", async ({ page }) => {
  const review = column(page, "col-review");
  const lines = () =>
    review.evaluate((column) =>
      [...column.querySelectorAll("*")].filter((item) =>
        [getComputedStyle(item), getComputedStyle(item, "::before")].some(
          ({ backgroundColor, height }) =>
            backgroundColor === "rgb(198, 244, 50)" && height === "2px"
        )
      ).length
    );
  await expect(card(page, "card-1")).toBeVisible();
  expect(await lines()).toBe(0);
  const start = (await card(page, "card-1").boundingBox())!;
  const end = (await card(page, "card-6").boundingBox())!;
  await page.mouse.move(start.x + 40, start.y + 20);
  await page.mouse.down();
  for (const y of [end.y + 5, end.y + end.height + 100]) {
    await page.mouse.move(end.x + 40, y, { steps: 8 });
    await expect.poll(lines).toBe(1);
  }
  await page.mouse.up();
  await expect.poll(lines).toBe(0);
});
