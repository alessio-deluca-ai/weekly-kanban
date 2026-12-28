import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  ask,
  boxes,
  calendar,
  card,
  column,
  deleteCard,
  dragOnto,
  editCard,
  invented,
  openCard,
  openSeedBoard,
  RED,
  saveThenReload,
  search,
  seedBoard,
  showTasks,
  stored,
  task,
  tasks,
  toggle,
  waitForSave,
} from "./helpers";

/** The order of the cards and Linear tasks in a column, from the top. */
const order = (page: Page, id: string) =>
  column(page, id)
    .locator('[data-testid^="card-"], [data-testid^="task-"]')
    .evaluateAll((items) =>
      items.map((item) => item.getAttribute("data-testid")!.replace(/^(card|task)-/, ""))
    );

test.describe("Linear tasks on the board", () => {
  test.use({ viewport: { width: 1440, height: 2000 } });
  test.beforeEach(({ page }) => openSeedBoard(page));

  test("sit below my cards, in the column that matches their status", async ({ page }) => {
    await expect(tasks(page)).toHaveCount(12);
    // Triage and Todo have no column of that name, and are not started.
    expect(await order(page, "col-backlog")).toEqual([
      "card-1", "card-2",
      "DEMO-5", "DEMO-6", "DEMO-3", "DEMO-8", "DEMO-7", "DEMO-2", "DEMO-1", "DEMO-4",
    ]);
    expect(await order(page, "col-discovery")).toEqual(["card-3"]);
    expect(await order(page, "col-progress")).toEqual([
      "card-4", "card-5", "DEMO-9", "DEMO-10",
    ]);
    expect(await order(page, "col-review")).toEqual(["card-6", "DEMO-11", "DEMO-12"]);
    expect(await order(page, "col-done")).toEqual(["card-7", "card-8"]);

    const shown = task(page, "DEMO-5");
    await expect(shown).toContainText("Linear DEMO-5");
    await expect(shown).toContainText("Order flour for the next month");
    await expect(shown.getByText(/^Due \d+ \w+$/)).toBeVisible();
    // One dashed line around all of them, and none around each.
    const groups = page.getByRole("region", { name: "Linear", exact: true });
    await expect(groups).toHaveCount(3);
    await expect(tasks(groups)).toHaveCount(12);
    for (const group of await groups.all()) {
      await expect(group).toHaveCSS("border-top-style", "dashed");
    }
    const around = (item: Locator) =>
      item.evaluate((element) => getComputedStyle(element).borderTopStyle);
    expect(await around(shown)).not.toBe("dashed");
    expect(await around(card(page, "card-1"))).not.toBe("dashed");
  });

  test("move when a column gets another name, and never disappear", async ({ page }) => {
    await expect(tasks(page)).toHaveCount(12);
    const rename = async (id: string, title: string) => {
      const input = column(page, id).getByLabel("Column title");
      const saved = waitForSave(page);
      await input.fill(title);
      await input.press("Enter");
      await saved;
    };
    await rename("col-discovery", "To do");
    await expect(tasks(column(page, "col-discovery"))).toHaveCount(5);
    for (const id of ["col-backlog", "col-discovery", "col-progress", "col-review"]) {
      await rename(id, `Other ${id}`);
    }
    await expect(tasks(column(page, "col-backlog"))).toHaveCount(12);
  });

  test("open in Linear in a new tab", async ({ page, context }) => {
    await context.route("https://linear.app/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "Linear" })
    );
    const opened = context.waitForEvent("page", { timeout: 5_000 });
    const link = task(page, "DEMO-5").getByRole("link", { name: "Order flour for the next month" });
    await expect(link).toHaveAttribute("title", /Opens in Linear\. It can't be moved here\.$/);
    await link.click();
    await expect(await opened).toHaveURL("https://linear.app/demo/issue/DEMO-5");
    await expect(page).toHaveURL(/#\/boards\/1$/);
  });

  test("open the Linear app, and never a tab, if the server says so", async ({ page, context }) => {
    const url = "linear://linear.app/test/issue/TST-1";
    await showTasks(page, () => [invented({ url })]);
    // Sees where the page goes, and keeps the real app closed.
    await page.addInitScript(() => {
      const opened: string[] = [];
      Object.assign(window, { opened });
      const { navigation } = window as unknown as { navigation: EventTarget };
      navigation.addEventListener("navigate", (event) => {
        const { url } = (event as Event & { destination: { url: string } }).destination;
        if (url.startsWith("linear:")) {
          opened.push(url);
          event.preventDefault();
        }
      });
    });
    await page.reload();
    const link = task(page, "TST-1").getByRole("link");
    await expect(link).toHaveAttribute("href", url);
    await expect(link).not.toHaveAttribute("target");
    await link.click();
    await link.click({ modifiers: ["ControlOrMeta"] });
    await link.click({ modifiers: ["Shift"] });
    await link.click({ button: "middle" });
    await link.press("Enter");
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { opened: string[] }).opened))
      .toEqual(Array(5).fill(url));
    // A tab would need a moment to open.
    await page.waitForTimeout(500);
    expect(context.pages()).toHaveLength(1);
    await expect(page).toHaveURL(/#\/boards\/1$/);
  });

  test("cannot be dragged, edited or deleted", async ({ page }) => {
    const shown = task(page, "DEMO-5");
    const { start, end } = await boxes(shown, column(page, "col-review"));
    const saves: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET") {
        saves.push(request.url());
      }
    });
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + 200, { steps: 12 });
    expect(await shown.boundingBox()).toEqual(start);
    await expect(tasks(page)).toHaveCount(12);
    await page.mouse.up();
    await expect(tasks(column(page, "col-review"))).toHaveCount(2);
    expect(saves).toEqual([]);
    await expect(shown.getByRole("link")).toHaveAttribute("draggable", "false");
    await expect(shown.locator("button, input, textarea")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Order flour/ })).toHaveCount(0);
  });

  test("are never saved with my board", async ({ page }) => {
    await expect(tasks(page)).toHaveCount(12);
    const saved: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET") {
        saved.push(request.postData() ?? "");
      }
    });
    const change = async (action: () => Promise<void>) => {
      const done = waitForSave(page);
      await action();
      await done;
    };
    const backlog = column(page, "col-backlog");
    await change(() => dragOnto(page, card(page, "card-6"), task(page, "DEMO-5")));
    await change(async () => {
      await backlog.getByRole("button", { name: "Add a card" }).click();
      await backlog.getByPlaceholder("Card title").fill("Mine");
      await backlog.getByRole("button", { name: "Add card", exact: true }).click();
    });
    await change(() => editCard(page, "card-1", { Title: "Edited" }));
    await change(() => deleteCard(page, "card-2"));

    expect(saved).toHaveLength(4);
    const board = await stored(page);
    for (const text of [...saved, JSON.stringify(board)]) {
      expect(text).not.toMatch(/DEMO-|linear/i);
    }
    // Eight cards, one added and one deleted.
    expect(Object.keys(board.cards)).toHaveLength(8);
  });

  test("do not mix up my cards when I drop one near them", async ({ page }) => {
    await expect(tasks(page)).toHaveCount(12);
    const expectOrder = async (ids: string[]) => {
      const own = async () =>
        (await order(page, "col-backlog")).filter((id) => id.startsWith("card-"));
      await expect.poll(own).toEqual(ids);
      await expect
        .poll(async () => (await stored(page)).columns[0].cardIds)
        .toEqual(ids);
      await page.reload();
      await expect(tasks(page)).toHaveCount(12);
      expect(await own()).toEqual(ids);
      expect((await order(page, "col-backlog")).slice(0, ids.length)).toEqual(ids);
    };
    // On a Linear task: to the end of my own cards.
    await dragOnto(page, card(page, "card-6"), task(page, "DEMO-3"));
    await expectOrder(["card-1", "card-2", "card-6"]);
    // From the same column, on the last Linear task.
    await dragOnto(page, card(page, "card-1"), task(page, "DEMO-4"));
    await expectOrder(["card-2", "card-6", "card-1"]);
    // Back up, on the first of my own cards.
    await dragOnto(page, card(page, "card-1"), card(page, "card-2"));
    await expectOrder(["card-1", "card-2", "card-6"]);
  });

  test("are hidden by the switch, which each board remembers", async ({ page }) => {
    await expect(toggle(page)).toBeChecked();
    await expect(tasks(page)).toHaveCount(12);
    await toggle(page).uncheck();
    await expect(tasks(page)).toHaveCount(0);
    // The calendar still needs the button.
    await expect(page.getByRole("button", { name: "Refresh" })).toBeVisible();
    await calendar(page).uncheck();
    await expect(page.getByRole("button", { name: "Refresh" })).toHaveCount(0);

    let requests = 0;
    page.on("request", (request) => {
      requests += request.url().endsWith("/api/linear") ? 1 : 0;
    });
    await page.reload();
    await expect(card(page, "card-1")).toBeVisible();
    await expect(toggle(page)).toBeEnabled();
    await expect(toggle(page)).not.toBeChecked();
    expect(requests).toBe(0);

    const other = await page.request.post("/api/boards", { data: { name: "Other" } });
    const { id } = await other.json();
    await page.goto(`/#/boards/${id}`);
    await expect(toggle(page)).toBeChecked();
    await expect(tasks(page)).toHaveCount(12);
    await page.request.delete(`/api/boards/${id}`);

    await page.goto("/#/boards/1");
    await expect(toggle(page)).not.toBeChecked();
    await toggle(page).check();
    await expect(tasks(page)).toHaveCount(12);
  });

  test("are off with a note when there is no key", async ({ page }) => {
    // The first load is over, so its request is not counted below.
    await expect(tasks(page)).toHaveCount(12);
    let requests = 0;
    await page.route("**/api/linear/status", (route) =>
      route.fulfill({ json: { isSetUp: false } })
    );
    page.on("request", (request) => {
      requests += request.url().endsWith("/api/linear") ? 1 : 0;
    });
    await page.reload();
    await expect(page.getByText("To turn them on, add LINEAR_API_KEY to .env")).toBeVisible();
    await expect(toggle(page)).not.toBeChecked();
    await expect(toggle(page)).toBeDisabled();
    await expect(card(page, "card-1")).toBeVisible();
    await expect(tasks(page)).toHaveCount(0);
    expect(requests).toBe(0);
  });

  test("have no page of their own any more", async ({ page }) => {
    await page.goto("/#/linear");
    await expect(page.getByRole("heading", { name: "Your boards" })).toBeVisible();
    await expect(page.getByRole("link", { name: "My board" })).toBeVisible();
    await expect(page.getByText("Linear")).toHaveCount(0);
  });

  for (const message of [
    "LINEAR_API_KEY is not set. Add it to .env and start the app again.",
    "Linear did not accept the key. Check LINEAR_API_KEY in .env.",
    "Linear is not answering. Please try again later.",
    "Linear is getting too many requests. Please try again in a few minutes.",
  ]) {
    test(`show "${message}", and my board still works`, async ({ page }) => {
      await page.route("**/api/linear", (route) =>
        route.fulfill({ status: 502, json: { detail: message } })
      );
      await page.reload();
      await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
      await saveThenReload(page, () => deleteCard(page, "card-1"));
      await expect(card(page, "card-2")).toBeVisible();
      await expect(card(page, "card-1")).toHaveCount(0);
    });
  }
});

test("refresh loads the Linear tasks again, and nothing else does", async ({ page }) => {
  let requests = 0;
  let title = "First title";
  await showTasks(page, () => {
    requests += 1;
    return [invented({ title })];
  });
  await page.clock.install({ time: new Date("2026-12-28T10:00:00") });
  const refresh = page.getByRole("button", { name: "Refresh" });
  await openSeedBoard(page);
  await expect(page.getByText("First title")).toBeVisible();
  await expect(refresh).toHaveAttribute("title", /Last update: 10:00:/);

  title = "Second title";
  await page.clock.runFor("01:00:00");
  await expect(page.getByText("First title")).toBeVisible();
  expect(requests).toBe(1);

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByText("Second title")).toBeVisible();
  await expect(refresh).toHaveAttribute("title", /Last update: 11:00:/);
  expect(requests).toBe(2);

  // A failed refresh keeps the tasks on screen.
  await page.route("**/api/linear", (route) =>
    route.fulfill({ status: 502, json: { detail: "Linear is not answering." } })
  );
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not answering" })).toBeVisible();
  await expect(page.getByText("Second title")).toBeVisible();
});

test("search filters both kinds of card, and dragging is off meanwhile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1500 });
  await openSeedBoard(page);
  await expect(tasks(page)).toHaveCount(12);
  const cards = page.locator('[data-testid^="card-"]');

  // "Design card layout" is mine, "Draw the new window display" is a Linear task.
  await search(page, "LAY");
  await expect(cards).toHaveCount(1);
  await expect(card(page, "card-5")).toBeVisible();
  await expect(tasks(page)).toHaveCount(1);
  await expect(task(page, "DEMO-10")).toBeVisible();

  const before = await stored(page);
  await dragOnto(page, card(page, "card-5"), column(page, "col-review"));
  await expect(column(page, "col-progress").getByTestId("card-card-5")).toBeVisible();
  expect(await stored(page)).toEqual(before);

  // An edit keeps the hidden cards on the board.
  const saved = waitForSave(page);
  await editCard(page, "card-5", { Title: "New layout" });
  await saved;

  await search(page, "");
  await expect(cards).toHaveCount(8);
  await expect(tasks(page)).toHaveCount(12);
  await dragOnto(page, card(page, "card-5"), card(page, "card-3"));
  await expect(column(page, "col-discovery").getByTestId("card-card-5")).toBeVisible();
});

test("a due date can be set, changed and removed", async ({ page }) => {
  await openSeedBoard(page);
  const mine = card(page, "card-1");
  const form = page.getByRole("dialog");
  const edit = async (action: () => Promise<void>) =>
    saveThenReload(page, async () => {
      await (await openCard(page, "card-1")).getByRole("button", { name: "Edit" }).click();
      await action();
      await form.getByRole("button", { name: "Save" }).click();
    });
  await expect(mine.getByText(/^(Due|Late)/)).toHaveCount(0);
  await edit(() => form.getByLabel("Due date").fill("2099-01-05"));
  await expect(mine.getByText("Due 5 Jan 2099")).toBeVisible();
  await edit(() => form.getByLabel("Due date").fill("2020-01-05"));
  await expect(mine.getByText("Late: 5 Jan 2020")).toHaveCSS("color", RED);

  // An edit of the title keeps the date, and so does a move.
  await edit(() => form.getByLabel("Title").fill("Edited"));
  await expect(mine.getByText("Late: 5 Jan 2020")).toBeVisible();
  await saveThenReload(page, () => dragOnto(page, mine, card(page, "card-3")));
  await expect(column(page, "col-discovery").getByText("Late: 5 Jan 2020")).toBeVisible();

  await edit(() => form.getByRole("button", { name: "Remove date" }).click());
  await expect(mine.getByText(/^(Due|Late)/)).toHaveCount(0);
  expect((await stored(page)).cards["card-1"]).not.toHaveProperty("dueDate");
});

test("a new card can have a due date", async ({ page }) => {
  await openSeedBoard(page);
  const review = column(page, "col-review");
  await saveThenReload(page, async () => {
    await review.getByRole("button", { name: "Add a card" }).click();
    await review.getByPlaceholder("Card title").fill("Dated");
    await review.getByLabel("Due date").fill("2099-03-01");
    await review.getByRole("button", { name: "Add card", exact: true }).click();
  });
  await expect(review.getByText("Due 1 Mar 2099")).toBeVisible();
});

/** My own card in Backlog and one in Done, and Linear tasks, all due on these days. */
const openWithDates = async (page: Page, today: string, yesterday: string) => {
  const board = structuredClone(seedBoard);
  board.cards["card-1"].dueDate = today;
  board.cards["card-2"].dueDate = yesterday;
  board.cards["card-7"].dueDate = yesterday;
  await showTasks(page, () => [
    invented({ identifier: "TODAY", dueDate: today }),
    invented({ identifier: "LATE", dueDate: yesterday }),
    invented({ identifier: "DONE", dueDate: yesterday, state: { name: "Done", type: "started" } }),
  ]);
  await openSeedBoard(page);
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
};

// "Today" is the day on the browser's clock. The container and Linear use another one.
for (const [place, timezoneId, time] of [
  // Still 27 December in UTC.
  ["just after midnight in Italy", "Europe/Rome", "2026-12-27T23:30:00Z"],
  ["late in the evening in Italy", "Europe/Rome", "2026-12-28T22:30:00Z"],
  // Already 29 December in UTC.
  ["in the evening in New York", "America/New_York", "2026-12-29T02:00:00Z"],
] as const) {
  test.describe(place, () => {
    test.use({ timezoneId });

    test("only dates before today are late, and none in the last column", async ({ page }) => {
      await page.clock.setFixedTime(new Date(time));
      await openWithDates(page, "2026-12-28", "2026-12-27");
      for (const due of [card(page, "card-1"), task(page, "TODAY")]) {
        const date = due.getByText("Due 28 Dec", { exact: true });
        await expect(date).toBeVisible();
        await expect(date).not.toHaveCSS("color", RED);
      }
      for (const late of [card(page, "card-2"), task(page, "LATE")]) {
        await expect(late.getByText("Late: 27 Dec")).toHaveCSS("color", RED);
      }
      for (const done of [card(page, "card-7"), task(page, "DONE")]) {
        const date = column(page, "col-done").locator(done).getByText("Due 27 Dec");
        await expect(date).toBeVisible();
        await expect(date).not.toHaveCSS("color", RED);
      }
    });
  });
}

test("a date turns red at midnight on a page that stays open", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-28T23:55:00") });
  await openWithDates(page, "2026-12-28", "2026-12-27");
  await expect(card(page, "card-1").getByText("Due 28 Dec")).toBeVisible();
  await page.clock.runFor("10:00");
  await expect(card(page, "card-1").getByText("Late: 28 Dec")).toBeVisible();
  await expect(task(page, "TODAY").getByText("Late: 28 Dec")).toBeVisible();
});

test("the real AI moves a card and keeps its due date @live", async ({ page }) => {
  await openSeedBoard(page);
  const board = structuredClone(seedBoard);
  board.cards["card-3"].dueDate = "2027-02-01";
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await expect(card(page, "card-3").getByText("Due 1 Feb")).toBeVisible();

  await ask(page, 'Move "Prototype analytics view" to the bottom of Review.');
  const moved = column(page, "col-review").getByTestId("card-card-3");
  await expect(moved).toBeVisible({ timeout: 55_000 });
  await page.reload();
  await expect(moved.getByText("Due 1 Feb")).toBeVisible();

  board.columns[1].cardIds = [];
  board.columns[3].cardIds.push("card-3");
  expect(await stored(page)).toEqual(board);
});
