import { expect, test, type Page } from "@playwright/test";
import type { BoardData } from "../src/lib/kanban";
import {
  boxes,
  card,
  column,
  dragOnto,
  invented,
  openSeedBoard,
  RED,
  search,
  seedBoard,
  showTasks,
  stored,
  task,
  toggle,
} from "./helpers";

const week = (page: Page, place: string) => page.getByTestId(`week-${place}`);
const choose = (page: Page, view: string) =>
  page.getByRole("group", { name: "View" }).getByRole("button", { name: view }).click();

/** The cards and Linear tasks in each column that has any. */
const shown = (page: Page) =>
  page.locator('[data-testid^="week-"]').evaluateAll((columns) =>
    Object.fromEntries(
      columns
        .map((item) => [
          item.getAttribute("data-testid")!.replace("week-", ""),
          [...item.querySelectorAll('[data-testid^="card-"], [data-testid^="task-"]')].map(
            (found) => found.getAttribute("data-testid")!.replace(/^(card|task)-/, "")
          ),
        ])
        .filter(([, ids]) => ids.length)
    )
  );

// Wednesday, in a week that crosses the new year.
const NOW = "2026-12-30T10:00:00";
const DATES = {
  "card-1": "2026-12-29", // Backlog, late
  "card-3": "2026-12-30", // Discovery, today
  "card-4": "2027-01-01", // In Progress
  "card-5": "2027-01-05", // In Progress, next week
  "card-7": "2026-12-28", // Done, on its day and not late
}; // card-2 and card-6 have no date. card-8 has none either, but is done.
const WEEK = {
  late: ["card-1", "LATE"],
  "2026-12-28": ["card-7"],
  "2026-12-30": ["card-3"],
  "2027-01-01": ["card-4", "FRIDAY"],
  none: ["card-2", "card-6", "UNDATED"],
};

const openWeek = async (page: Page, now = NOW) => {
  await page.clock.install({ time: new Date(now) });
  await showTasks(page, () => [
    invented({ identifier: "LATE", dueDate: "2026-12-01" }),
    invented({
      identifier: "FRIDAY",
      title: "Friday task",
      dueDate: "2027-01-01",
      state: { name: "In Review", type: "started" },
    }),
    invented({ identifier: "UNDATED" }),
    // In the last column without a date, so in no week column.
    invented({ identifier: "DONE", state: { name: "Done", type: "started" } }),
  ]);
  await openSeedBoard(page);
  const board: BoardData = structuredClone(seedBoard);
  for (const [id, dueDate] of Object.entries(DATES)) {
    board.cards[id].dueDate = dueDate;
  }
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await choose(page, "Week");
  await expect(task(page, "FRIDAY")).toBeVisible();
  return board;
};

test.describe("the week", () => {
  test.use({ viewport: { width: 2200, height: 1200 } });

  test("crosses the new year, with today marked", async ({ page }) => {
    await openWeek(page);
    const columns = page.locator('[data-testid^="week-"]');
    await expect(columns.locator("h3")).toHaveText([
      "Late",
      "Mon 28",
      "Tue 29",
      "Wed 30 · today",
      "Thu 31",
      "Fri 1",
      "Sat 2",
      "Sun 3",
      "No date",
    ]);
    const names = await columns.evaluateAll((all) =>
      all.map((item) => item.getAttribute("aria-label"))
    );
    expect(names).toEqual([
      "Late",
      "Mon 28 Dec",
      "Tue 29 Dec",
      "Wed 30 Dec",
      "Thu 31 Dec",
      "Fri 1 Jan",
      "Sat 2 Jan",
      "Sun 3 Jan",
      "No date",
    ]);
    await expect(page.getByText("28 Dec 2026 to 3 Jan 2027")).toBeVisible();
    await expect(page.locator('[aria-current="date"]')).toHaveCount(1);
    await expect(week(page, "2026-12-30").getByText("today", { exact: true })).toBeVisible();
    expect(await shown(page)).toEqual(WEEK);
  });

  test("each card says its board column, and late dates are red", async ({ page }) => {
    await openWeek(page);
    await expect(card(page, "card-1").getByText("Backlog", { exact: true })).toBeVisible();
    await expect(card(page, "card-4").getByText("In Progress", { exact: true })).toBeVisible();
    await expect(task(page, "FRIDAY").getByText("Review", { exact: true })).toBeVisible();
    for (const late of [card(page, "card-1"), task(page, "LATE")]) {
      await expect(late.getByText(/^Late: /)).toHaveCSS("color", RED);
    }
    // The day of the column says the date already.
    for (const onItsDay of [card(page, "card-7"), task(page, "FRIDAY")]) {
      await expect(onItsDay.getByText(/^(Due|Late)/)).toHaveCount(0);
    }
    await choose(page, "Board");
    await expect(card(page, "card-7").getByText("Due 28 Dec")).not.toHaveCSS("color", RED);
    await expect(card(page, "card-1").getByText("Backlog", { exact: true })).toHaveCount(0);
  });

  test("the arrows show other weeks, and This week goes back", async ({ page }) => {
    await openWeek(page);
    const back = page.getByRole("button", { name: "This week" });
    const always = { late: WEEK.late, none: WEEK.none };
    await expect(back).toBeDisabled();
    await page.getByRole("button", { name: "Week after" }).click();
    await expect(page.getByText("4 Jan 2027 to 10 Jan 2027")).toBeVisible();
    await expect(page.locator('[aria-current="date"]')).toHaveCount(0);
    expect(await shown(page)).toEqual({ ...always, "2027-01-05": ["card-5"] });

    await back.click();
    expect(await shown(page)).toEqual(WEEK);
    await page.getByRole("button", { name: "Week before" }).click();
    await expect(page.getByText("21 Dec 2026 to 27 Dec 2026")).toBeVisible();
    // A late card is in Late, not on its day.
    expect(await shown(page)).toEqual(always);
    await page.getByRole("button", { name: "Week after" }).click();
    expect(await shown(page)).toEqual(WEEK);
  });

  test("a new week starts at midnight on a page that stays open", async ({ page }) => {
    await openWeek(page, "2027-01-03T23:55:00");
    await expect(week(page, "2027-01-03").getByText("today", { exact: true })).toBeVisible();
    await page.clock.runFor("10:00");
    await expect(week(page, "2027-01-04").getByText("today", { exact: true })).toBeVisible();
    await expect(week(page, "late").getByTestId("card-card-4")).toBeVisible();
  });

  test("dragging changes only the date", async ({ page }) => {
    const board = await openWeek(page);
    const expectDate = async (id: string, dueDate: string | undefined, place: string) => {
      if (dueDate) {
        board.cards[id].dueDate = dueDate;
      } else {
        delete board.cards[id].dueDate;
      }
      await expect(week(page, place).getByTestId(`card-${id}`)).toBeVisible();
      // The columns and the order of the cards stay the same too.
      await expect.poll(() => stored(page)).toEqual(board);
    };
    await dragOnto(page, card(page, "card-2"), week(page, "2027-01-02"));
    await expectDate("card-2", "2027-01-02", "2027-01-02");
    await dragOnto(page, card(page, "card-1"), week(page, "2026-12-31"));
    await expectDate("card-1", "2026-12-31", "2026-12-31");
    // On another card: the day decides, and the order of the board stays.
    await dragOnto(page, card(page, "card-6"), card(page, "card-4"));
    await expectDate("card-6", "2027-01-01", "2027-01-01");
    await dragOnto(page, card(page, "card-3"), week(page, "none"));
    await expectDate("card-3", undefined, "none");
    // A day that is over makes the card late, unless it is finished.
    await dragOnto(page, card(page, "card-4"), week(page, "2026-12-29"));
    await expectDate("card-4", "2026-12-29", "late");
    await dragOnto(page, card(page, "card-7"), week(page, "2026-12-29"));
    await expectDate("card-7", "2026-12-29", "2026-12-29");
  });

  for (const [what, id, place, message] of [
    ["any card on Late", "card-2", "late", "Not allowed: pick a day"],
    ["a finished card on No date", "card-7", "none", "Not allowed: a finished card needs"],
  ]) {
    test(`shows that dropping ${what} is not allowed`, async ({ page }) => {
      const board = await openWeek(page);
      const target = week(page, place);
      await expect(page.getByText("Not allowed")).toHaveCount(0);
      const { start, end } = await boxes(card(page, id), target);
      await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
      await page.mouse.down();
      await page.mouse.move(end.x + end.width / 2, end.y + 300, { steps: 12 });
      await expect(target.getByText(message)).toBeVisible();
      await expect(target).toHaveCSS("box-shadow", new RegExp(RED.replace(/[()]/g, "\\$&")));
      await page.mouse.up();
      await expect(page.getByText("Not allowed")).toHaveCount(0);
      expect(await shown(page)).toEqual(WEEK);
      expect(await stored(page)).toEqual(board);
    });
  }

  test("an unfinished card may be dropped on No date", async ({ page }) => {
    await openWeek(page);
    const { start, end } = await boxes(card(page, "card-4"), week(page, "none"));
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + 300, { steps: 12 });
    await expect(week(page, "late").getByText("Not allowed")).toBeVisible();
    await expect(week(page, "none").getByText("Not allowed")).toHaveCount(0);
    await page.mouse.up();
  });

  test("a Linear task cannot be moved", async ({ page }) => {
    const board = await openWeek(page);
    const { start, end } = await boxes(task(page, "UNDATED"), week(page, "2026-12-31"));
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + 300, { steps: 12 });
    expect(await task(page, "UNDATED").boundingBox()).toEqual(start);
    await page.mouse.up();
    expect(await shown(page)).toEqual(WEEK);
    expect(await stored(page)).toEqual(board);
  });

  test("the search and the Linear switch work as on the board", async ({ page }) => {
    const board = await openWeek(page);
    await search(page).fill("FRI");
    expect(await shown(page)).toEqual({ "2027-01-01": ["FRIDAY"] });
    await search(page).fill("signals");
    expect(await shown(page)).toEqual({ none: ["card-2"] });
    await dragOnto(page, card(page, "card-2"), week(page, "2026-12-31"));
    expect(await shown(page)).toEqual({ none: ["card-2"] });
    expect(await stored(page)).toEqual(board);

    await search(page).fill("");
    await toggle(page).uncheck();
    expect(await shown(page)).toEqual({
      late: ["card-1"],
      "2026-12-28": ["card-7"],
      "2026-12-30": ["card-3"],
      "2027-01-01": ["card-4"],
      none: ["card-2", "card-6"],
    });
  });

  test("a card can be edited in the week", async ({ page }) => {
    await openWeek(page);
    await card(page, "card-2").getByRole("button", { name: /^edit/i }).click();
    await card(page, "card-2").getByLabel("Due date").fill("2027-01-02");
    await card(page, "card-2").getByRole("button", { name: "Save" }).click();
    await expect(week(page, "2027-01-02").getByTestId("card-card-2")).toBeVisible();
  });
});

test("each board remembers Board or Week", async ({ page }) => {
  await openSeedBoard(page);
  await expect(column(page, "col-backlog")).toBeVisible();
  await choose(page, "Week");
  await page.reload();
  await expect(week(page, "late")).toBeVisible();
  await expect(column(page, "col-backlog")).toHaveCount(0);

  const other = await page.request.post("/api/boards", { data: { name: "Other" } });
  const { id } = await other.json();
  await page.goto(`/#/boards/${id}`);
  await expect(column(page, "col-backlog")).toBeVisible();
  await page.request.delete(`/api/boards/${id}`);
  await page.goto("/#/boards/1");
  await expect(week(page, "late")).toBeVisible();
});

for (const [timezoneId, time] of [
  // Monday in Italy, still Sunday in UTC.
  ["Europe/Rome", "2026-12-27T23:30:00Z"],
  // Still Monday in New York, already Tuesday in UTC.
  ["America/New_York", "2026-12-29T02:00:00Z"],
]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });
    test("today comes from the clock of the browser", async ({ page }) => {
      await page.clock.setFixedTime(new Date(time));
      await openSeedBoard(page);
      await choose(page, "Week");
      await expect(
        week(page, "2026-12-28").getByText("today", { exact: true })
      ).toBeVisible();
    });
  });
}

test("the week fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeedBoard(page);
  await choose(page, "Week");
  await expect(week(page, "late")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
