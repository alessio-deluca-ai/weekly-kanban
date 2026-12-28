import { devices, expect, test, type Page } from "@playwright/test";
import type { BoardData } from "../src/lib/kanban";
import {
  card,
  dragOnto,
  invented,
  openChat,
  openSeedBoard,
  RED,
  search,
  seedBoard,
  showTasks,
  stored,
  task,
} from "./helpers";

test.use({ viewport: { width: 1440, height: 900 }, timezoneId: "Europe/Rome" });

const TODAY = "2026-12-30";
const DAYS = [
  "2026-12-28", "2026-12-29", TODAY, "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
];
const LONG = "A very long title that goes on and on, so that it never fits on two lines of a card";
const week = (page: Page, place: string) => page.getByTestId(`week-${place}`);
const plan = (page: Page) => page.getByRole("complementary", { name: "Plan my week" });
const layout = (page: Page, name: string) =>
  page.getByRole("group", { name: "Week as" }).getByRole("button", { name, exact: true });
const showWeek = (page: Page) =>
  page.getByRole("button", { name: "Week", exact: true }).click();
const isShown = async (page: Page, name: string) => {
  await expect(layout(page, name)).toHaveAttribute("aria-pressed", "true");
  const [first, second] = await places(page, DAYS.slice(0, 2));
  // Side by side, or below each other.
  expect(first.top === second.top).toBe(name === "Columns");
};

const places = async (page: Page, ids: string[]) => {
  await expect(week(page, ids[0])).toBeVisible();
  return Promise.all(
    ids.map((id) =>
      week(page, id).evaluate((element) => {
        const { left, right, top, bottom, width } = element.getBoundingClientRect();
        return { left, right, top, bottom, width };
      })
    )
  );
};

/** What is in each place, whatever it looks like. */
const inside = (page: Page) =>
  page.locator('[data-testid^="week-"]').evaluateAll((all) =>
    all.map((place) => [
      place.getAttribute("data-testid"),
      [...place.querySelectorAll('[data-testid^="card-"], [data-testid^="task-"], [data-testid="event"]')].map(
        (item) =>
          item.getAttribute("data-testid") === "event"
            ? item.textContent!.replace(/\s+/g, " ").trim()
            : item.getAttribute("data-testid")
      ),
    ])
  );

const openWeek = async (page: Page, { isLate = true } = {}) => {
  await page.clock.install({ time: new Date(`${TODAY}T10:00:00+01:00`) });
  await showTasks(page, () => [
    invented({ identifier: "TST-1", title: LONG, dueDate: TODAY, priorityLabel: "Urgent" }),
    invented({ identifier: "TST-2" }),
  ]);
  await page.route("**/api/calendar?*", (route) =>
    route.fulfill({
      json: {
        demo: false,
        problems: [],
        events: [
          { day: TODAY, time: "09:00", title: LONG },
          { day: "2027-01-01", time: "All day", title: "Bread fair" },
        ],
      },
    })
  );
  await openSeedBoard(page);
  const board: BoardData = structuredClone(seedBoard);
  Object.assign(board.cards["card-1"], { title: LONG, dueDate: TODAY });
  board.cards["card-4"].dueDate = isLate ? "2026-12-20" : "2026-12-31";
  board.cards["card-5"].dueDate = "2027-01-05";
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await showWeek(page);
  await expect(page.getByTestId("event")).toHaveCount(2);
  await expect(task(page, "TST-1")).toBeVisible();
  return board;
};

const answerPlan = (page: Page) =>
  page.route("**/api/boards/1/plan", (route) =>
    route.fulfill({
      json: {
        problems: null,
        proposals: [
          { cardId: "card-2", day: TODAY, reason: "It helps.", size: "small" },
          { cardId: "card-3", day: TODAY, reason: "It is next.", size: "small" },
        ],
        planned: [],
        days: DAYS.slice(2).map((day) => ({ day, minutes: 160 })),
      },
    })
  );

test.describe("the switch", () => {
  test("starts on Columns, and each board remembers its own", async ({ page }) => {
    await openWeek(page);
    await isShown(page, "Columns");
    await layout(page, "List").click();
    await isShown(page, "List");
    await page.reload();
    await isShown(page, "List");

    const other = await page.request.post("/api/boards", { data: { name: "Other" } });
    const { id } = await other.json();
    await page.goto(`/#/boards/${id}`);
    await showWeek(page);
    await isShown(page, "Columns");
    await page.request.delete(`/api/boards/${id}`);
    await page.goto("/#/boards/1");
    await isShown(page, "List");
    await layout(page, "Columns").click();
    await page.reload();
    await isShown(page, "Columns");
  });

  test("is only in the week", async ({ page }) => {
    await openWeek(page);
    await page.getByRole("button", { name: "Board", exact: true }).click();
    await expect(page.getByRole("group", { name: "Week as" })).toHaveCount(0);
  });

  test("keeps the week, the search and the chat, and shows the same", async ({ page }) => {
    const board = await openWeek(page);
    const all = await inside(page);
    await layout(page, "List").click();
    await isShown(page, "List");
    expect(await inside(page)).toEqual(all);

    await page.getByRole("button", { name: "Week after" }).click();
    await search(page, "layout");
    await openChat(page);
    await page.getByLabel("Message", { exact: true }).fill("Half a question");
    for (const name of ["Columns", "List"]) {
      await layout(page, name).click();
      await expect(layout(page, name)).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByText("4 Jan 2027 to 10 Jan 2027")).toBeVisible();
      await expect(page.getByLabel("Search cards")).toHaveValue("layout");
      await expect(week(page, "2027-01-05").getByTestId("card-card-5")).toBeVisible();
      await expect(page.locator('[data-testid^="card-"]')).toHaveCount(1);
      await expect(page.getByLabel("Message", { exact: true })).toHaveValue("Half a question");
    }
    expect(await stored(page)).toEqual(board);
  });

  test("keeps an open plan and what was chosen in it", async ({ page }) => {
    await openWeek(page);
    await answerPlan(page);
    await page.getByRole("button", { name: "Plan my week" }).click();
    const first = page.getByTestId("proposal-card-2");
    await first.getByLabel(/^Size of/).selectOption("large");
    await page.getByTestId("proposal-card-3").getByRole("button", { name: "Refuse" }).click();
    for (const name of ["List", "Columns"]) {
      await layout(page, name).click();
      await isShown(page, name);
      await expect(first.getByLabel(/^Size of/)).toHaveValue("large");
      await expect(
        page.getByTestId("proposal-card-3").getByRole("button", { name: "Refused" })
      ).toBeVisible();
      await expect(week(page, TODAY).locator("dd")).toHaveText(["2 h 40 min", "2 h"]);
      await expect(week(page, "none")).toHaveCount(0);
    }
    await first.getByRole("button", { name: "Accept" }).click();
    await expect.poll(async () => (await stored(page)).cards["card-2"].dueDate).toBe(TODAY);
  });

  test("works with the keyboard", async ({ page }) => {
    await openWeek(page);
    for (const name of ["List", "Columns"]) {
      await expect(async () => {
        await page.keyboard.press("Tab");
        await expect(layout(page, name)).toBeFocused({ timeout: 1 });
      }).toPass({ intervals: [1] });
      await page.keyboard.press("Enter");
      await isShown(page, name);
      await expect(layout(page, name)).toBeFocused();
    }
  });
});

test.describe("Columns", () => {
  for (const width of [1720, 1440]) {
    test(`all fit at ${width} pixels, with Late, the chat or a plan`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openWeek(page);
      await answerPlan(page);
      const all = ["late", ...DAYS, "none"];
      const fits = async (last: number) => {
        const sideways = await page
          .getByRole("region", { name: "Week" })
          .evaluate(({ parentElement: board }) => board!.scrollWidth - board!.clientWidth);
        expect(sideways).toBe(0);
        expect(last).toBeCloseTo(width - 32, 0);
      };
      const columns = await places(page, all);
      expect(columns[0].left).toBe(32);
      await fits(columns.at(-1)!.right);
      // The same start and the same width, except for No date.
      expect(new Set(columns.map(({ top }) => top)).size).toBe(1);
      for (const day of columns.slice(0, 8)) {
        expect(day.width).toBeCloseTo(columns[0].width, 0);
      }
      expect(columns.at(-1)!.width).toBeGreaterThan(columns[0].width * 1.1);
      columns.slice(1).forEach((column, index) =>
        expect(column.left).toBeGreaterThan(columns[index].right)
      );

      await openChat(page);
      await expect(page.getByRole("complementary", { name: "AI assistant" })).toBeVisible();
      expect(await places(page, all)).toEqual(columns);
      await page.getByRole("button", { name: "Hide AI assistant" }).click();

      await page.getByRole("button", { name: "Plan my week" }).click();
      await expect(page.getByTestId("proposal-card-2")).toBeVisible();
      const planBox = (await plan(page).boundingBox())!;
      await fits(planBox.x + planBox.width);
      expect((await places(page, ["2027-01-03"]))[0].right).toBeLessThan(planBox.x);
    });
  }

  test("show today in lime, and Late only if something is late", async ({ page }) => {
    await openWeek(page, { isLate: false });
    await expect(week(page, "late")).toHaveCount(0);
    const today = week(page, TODAY).getByRole("heading", { level: 3 });
    await expect(today).toHaveText("Wed 30 · today");
    await expect(today).toHaveCSS("color", "rgb(198, 244, 50)");
    await expect(week(page, "2026-12-31").getByRole("heading", { level: 3 })).toHaveCSS(
      "color",
      "rgb(242, 242, 242)"
    );
  });

  test("have events, then my cards, then the Linear tasks in one dashed line", async ({ page }) => {
    await openWeek(page);
    const event = week(page, TODAY).getByTestId("event");
    const own = card(page, "card-1");
    const group = week(page, TODAY).getByRole("region", { name: "Linear" });
    await expect(group).toHaveCSS("border-top-style", "dashed");
    const [first, second, third] = [
      (await event.boundingBox())!, (await own.boundingBox())!, (await group.boundingBox())!,
    ];
    // Two lines of 16, although the title needs more.
    expect(first.height).toBe(32);
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    expect(third.y).toBeGreaterThanOrEqual(second.y + second.height);
    expect((await own.getByRole("heading").boundingBox())!.height).toBe(40);
    await expect(own.locator("p").last()).toHaveText("Backlog");
    await expect(task(page, "TST-1").locator("p")).toHaveText("Linear TST-1 · Backlog · Urgent");
    // The date is in the way everywhere but in Late.
    const late = card(page, "card-4").locator("p").last();
    await expect(late).toHaveText("Late: 20 Dec · In Progress");
    await expect(late.getByText("Late: 20 Dec")).toHaveCSS("color", RED);
  });

  test("take a card at the very end of an empty day", async ({ page }) => {
    const board = await openWeek(page);
    const [day] = await places(page, ["2027-01-03"]);
    const start = (await card(page, "card-2").boundingBox())!;
    await page.waitForLoadState("networkidle");
    await page.mouse.move(start.x + 20, start.y + 20);
    await page.mouse.down();
    await page.mouse.move(day.left + 20, day.bottom - 10, { steps: 12 });
    await page.mouse.up();
    board.cards["card-2"].dueDate = "2027-01-03";
    await expect.poll(() => stored(page)).toEqual(board);
  });
});

test.describe("List", () => {
  test.beforeEach(async ({ page }) => {
    await openWeek(page, { isLate: false });
    await layout(page, "List").click();
    await isShown(page, "List");
  });

  test("has no Late if nothing is late, and says it where nothing is planned", async ({ page }) => {
    await expect(week(page, "late")).toHaveCount(0);
    for (const day of ["2026-12-28", "2026-12-29", "2027-01-02", "2027-01-03"]) {
      await expect(week(page, day).getByText("Nothing planned")).toBeVisible();
    }
    await expect(page.getByText("Nothing planned")).toHaveCount(4);
  });

  test("has one row for each day, with today in lime", async ({ page }) => {
    const today = week(page, TODAY).getByRole("heading", { level: 3 });
    await expect(today).toHaveText("Wed 30 · today");
    await expect(today).toHaveCSS("color", "rgb(198, 244, 50)");
    const rows = await places(page, DAYS);
    rows.slice(1).forEach((row, index) => {
      expect(row.left).toBe(rows[0].left);
      expect(row.top).toBeGreaterThanOrEqual(rows[index].bottom);
    });
  });

  test("No date is on the right, and below the list on a narrow screen", async ({ page }) => {
    const list = page.getByRole("region", { name: "Week" });
    const right = (await week(page, "none").boundingBox())!;
    const beside = (await list.boundingBox())!;
    expect(right.x).toBeGreaterThan(beside.x + beside.width);
    expect(right.y).toBe(beside.y);
    await page.setViewportSize({ width: 1024, height: 768 });
    const above = (await list.boundingBox())!;
    const below = (await week(page, "none").boundingBox())!;
    expect(below.x).toBe(above.x);
    expect(below.y).toBeGreaterThan(above.y + above.height);
  });
});

test.describe("on a phone", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor } = devices["iPhone 15"];
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor });

  test("a tap switches, and both fit the screen", async ({ page }) => {
    await openWeek(page);
    for (const name of ["List", "Columns"]) {
      await layout(page, name).tap();
      await expect(layout(page, name)).toHaveAttribute("aria-pressed", "true");
      expect((await layout(page, name).boundingBox())!.height).toBeGreaterThanOrEqual(36);
      await expect(card(page, "card-1")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    }
    // The days are below each other.
    const [first, second] = await places(page, DAYS.slice(0, 2));
    expect(second.top).toBeGreaterThanOrEqual(first.bottom);
  });
});

test("a card dragged in one layout is on the same day in the other", async ({ page }) => {
  await openWeek(page);
  await dragOnto(page, card(page, "card-2"), week(page, "2027-01-02"));
  await expect(week(page, "2027-01-02").getByTestId("card-card-2")).toBeVisible();
  await layout(page, "List").click();
  await expect(week(page, "2027-01-02").getByTestId("card-card-2")).toBeVisible();
  await dragOnto(page, card(page, "card-2"), week(page, "none"));
  await layout(page, "Columns").click();
  await expect(week(page, "none").getByTestId("card-card-2")).toBeVisible();
});
