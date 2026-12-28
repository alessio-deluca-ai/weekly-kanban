import { expect, test, type Locator, type Page } from "@playwright/test";
import type { CalendarWeek } from "../src/lib/api";
import type { BoardData } from "../src/lib/kanban";
import {
  aiChanges,
  ask,
  boxes,
  calendar,
  card,
  dragOnto,
  openChat,
  openSeedBoard,
  search,
  seedBoard,
  stored,
  tasks,
  toggle,
} from "./helpers";

test.use({
  viewport: { width: 1440, height: 1000 },
  timezoneId: "Europe/Rome",
});

const week = (page: Page, place: string) => page.getByTestId(`week-${place}`);
const events = (scope: Page | Locator) => scope.getByTestId("event");
const panel = (page: Page) => page.getByRole("complementary", { name: "AI assistant" });
const sight = (page: Page) => panel(page).getByText(/^The AI sees/);
const choose = (page: Page, view: string) =>
  page.getByRole("group", { name: "View" }).getByRole("button", { name: view }).click();

const PROBLEM = "Google Calendar is not answering. Please try again later.";
const EVENTS = [
  { day: "2026-12-29", time: "All day", title: "Bread fair" },
  { day: "2026-12-29", time: "09:30", title: "Invented meeting" },
  { day: "2026-12-30", time: "22:00", title: "Night baking" },
  { day: "2026-12-31", time: "Until 01:30", title: "Night baking" },
];

/** Answer like the server, and keep the addresses that were asked for. */
const showCalendar = async (page: Page, answer: () => Partial<CalendarWeek>) => {
  const asked: URLSearchParams[] = [];
  await page.route("**/api/calendar?*", async (route) => {
    asked.push(new URL(route.request().url()).searchParams);
    await route.fulfill({ json: { demo: false, events: [], problems: [], ...answer() } });
  });
  return asked;
};

/** Wednesday 30 December 2026, with every card on a day: Late and No date are empty. */
const openWeek = async (page: Page, change?: (board: BoardData) => void) => {
  await page.clock.install({ time: new Date("2026-12-30T10:00:00+01:00") });
  await page.addInitScript(() => localStorage.setItem("linear-tasks-1", "off"));
  await openSeedBoard(page);
  const board: BoardData = structuredClone(seedBoard);
  for (const item of Object.values(board.cards)) {
    item.dueDate = "2026-12-31";
  }
  change?.(board);
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await choose(page, "Week");
  await expect(card(page, "card-1")).toBeVisible();
  return board;
};

test.describe("the events", () => {
  test("are the first lines of each day in grey, with time and title", async ({ page }) => {
    await showCalendar(page, () => ({ events: EVENTS }));
    await openWeek(page);
    await expect(events(week(page, "2026-12-29"))).toHaveText([
      "All day Bread fair",
      "09:30 Invented meeting",
    ]);
    await expect(events(week(page, "2026-12-30"))).toHaveText(["22:00 Night baking"]);
    const last = events(week(page, "2026-12-31"));
    await expect(last).toHaveText(["Until 01:30 Night baking"]);
    await expect(last).toHaveCSS("color", "rgb(154, 154, 154)");
    const top = (await last.boundingBox())!;
    expect(top.y + top.height).toBeLessThanOrEqual((await card(page, "card-1").boundingBox())!.y);
    await expect(events(page)).toHaveCount(4);
  });

  test("cannot be dragged, edited or deleted", async ({ page }) => {
    await showCalendar(page, () => ({ events: EVENTS }));
    const board = await openWeek(page);
    const event = events(week(page, "2026-12-30"));
    await expect(event.locator("button, a, input")).toHaveCount(0);
    const { start } = await boxes(event, week(page, "2027-01-01"));
    await dragOnto(page, event, week(page, "2027-01-01"));
    expect(await event.boundingBox()).toEqual(start);
    expect(await stored(page)).toEqual(board);
  });

  test("are not on the board, and the search does not hide them", async ({ page }) => {
    await showCalendar(page, () => ({ events: EVENTS }));
    await openWeek(page);
    await search(page, "nothing like this");
    await expect(card(page, "card-1")).toHaveCount(0);
    await expect(events(page)).toHaveCount(4);
    await choose(page, "Board");
    await expect(card(page, "card-1")).toHaveCount(0);
    await expect(events(page)).toHaveCount(0);
    await expect(calendar(page)).toBeChecked();
  });

  test("come for the week on the screen, in the time zone of the browser", async ({
    page,
  }) => {
    const asked = await showCalendar(page, () => ({ events: EVENTS }));
    await openWeek(page);
    await expect(events(page)).toHaveCount(4);
    await page.getByRole("button", { name: "Week after" }).click();
    await expect(events(page)).toHaveCount(0);
    await expect.poll(() => asked.at(-1)!.get("monday")).toBe("2027-01-04");
    await page.getByRole("button", { name: "This week" }).click();
    await expect(events(page)).toHaveCount(4);
    expect(asked.at(-1)!.get("monday")).toBe("2026-12-28");
    expect(new Set(asked.map((query) => query.get("timeZone")))).toEqual(
      new Set(["Europe/Rome"])
    );
  });

  test("of the demo mode are invented and come from the server", async ({ page }) => {
    await openSeedBoard(page);
    await choose(page, "Week");
    await expect(page.getByText("Demo mode: this calendar is invented.")).toBeVisible();
    await expect(events(page).filter({ hasText: "All day Bread fair" })).toHaveCount(2);
    await expect(events(page).filter({ hasText: "Night baking" })).toHaveText([
      "22:00 Night baking",
      "Until 01:30 Night baking",
    ]);
  });
});

test.describe("the switch and Refresh", () => {
  test("hide the events, remembered for each board", async ({ page }) => {
    const asked = await showCalendar(page, () => ({ events: EVENTS }));
    await openWeek(page);
    await calendar(page).uncheck();
    await expect(events(page)).toHaveCount(0);
    const before = asked.length;
    await page.reload();
    await expect(card(page, "card-1")).toBeVisible();
    await expect(calendar(page)).toBeEnabled();
    await expect(calendar(page)).not.toBeChecked();
    expect(asked).toHaveLength(before);

    const other = await page.request.post("/api/boards", { data: { name: "Other" } });
    const { id } = await other.json();
    await page.goto(`/#/boards/${id}`);
    await expect(calendar(page)).toBeChecked();
    await page.request.delete(`/api/boards/${id}`);
    await page.goto("/#/boards/1");
    await expect(calendar(page)).not.toBeChecked();
    await calendar(page).check();
    await expect(events(page)).toHaveCount(4);
  });

  test("Refresh loads Linear and the calendar, and nothing loads by itself", async ({
    page,
  }) => {
    let title = "Before";
    const asked = await showCalendar(page, () => ({
      events: [{ day: "2026-12-30", time: "10:00", title }],
    }));
    let linearLoads = 0;
    await page.route("**/api/linear", async (route) => {
      linearLoads += 1;
      await route.continue();
    });
    await openWeek(page);
    await toggle(page).check();
    await expect(events(page)).toHaveText(["10:00 Before"]);
    await expect.poll(() => linearLoads).toBe(1);
    const before = asked.length;
    await page.clock.runFor("30:00");
    expect(asked).toHaveLength(before);
    expect(linearLoads).toBe(1);

    title = "After";
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(events(page)).toHaveText(["10:00 After"]);
    await expect.poll(() => linearLoads).toBe(2);
    expect(asked).toHaveLength(before + 1);
  });
});

test.describe("when something is wrong", () => {
  test("a message says so, and the rest keeps working", async ({ page }) => {
    let problems = [`Calendar 2 of 2: ${PROBLEM}`];
    await showCalendar(page, () => ({ events: EVENTS, problems }));
    await openWeek(page);
    const message = page.getByRole("alert").filter({ hasText: PROBLEM });
    await expect(message).toHaveText([`Calendar 2 of 2: ${PROBLEM}`]);
    // The other calendar and the cards.
    await expect(events(page)).toHaveCount(4);
    await dragOnto(page, card(page, "card-1"), week(page, "2027-01-01"));
    await expect(week(page, "2027-01-01").getByTestId("card-card-1")).toBeVisible();

    problems = [];
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(message).toHaveCount(0);
  });

  test("a missing address switches it off, with the way to add it", async ({ page }) => {
    await page.route("**/api/calendar/status", (route) =>
      route.fulfill({ json: { isSetUp: false } })
    );
    await openWeek(page);
    await expect(calendar(page)).toBeDisabled();
    await expect(page.getByText("add GOOGLE_CALENDAR_ICS_URL to .env")).toBeVisible();
    await openChat(page);
    await expect(sight(page)).toHaveText("The AI sees your cards.");
  });
});

test.describe("the list", () => {
  test("has no Late if nothing is late, and says it where nothing is planned", async ({
    page,
  }) => {
    await showCalendar(page, () => ({ events: EVENTS }));
    await openWeek(page);
    await expect(events(page)).toHaveCount(4);
    await expect(week(page, "late")).toHaveCount(0);
    for (const day of ["2026-12-28", "2027-01-01", "2027-01-02", "2027-01-03"]) {
      await expect(week(page, day).getByText("Nothing planned")).toBeVisible();
    }
    await expect(page.getByText("Nothing planned")).toHaveCount(4);
  });

  test("a card can be dropped on an empty No date", async ({ page }) => {
    const board = await openWeek(page);
    await dragOnto(page, card(page, "card-1"), week(page, "none"));
    await expect(week(page, "none").getByTestId("card-card-1")).toBeVisible();
    delete board.cards["card-1"].dueDate;
    await expect.poll(() => stored(page)).toEqual(board);
  });

  test("has one row for each day, with today in lime", async ({ page }) => {
    await openWeek(page);
    const today = week(page, "2026-12-30").getByRole("heading");
    await expect(today).toHaveText("Wed 30 · today");
    await expect(today).toHaveCSS("color", "rgb(198, 244, 50)");
    const rows = await page.locator('[data-testid^="week-2"]').evaluateAll((days) =>
      days.map((day) => {
        const { left, top, bottom } = day.getBoundingClientRect();
        return { left, top, bottom };
      })
    );
    expect(rows).toHaveLength(7);
    rows.slice(1).forEach((row, index) => {
      expect(row.left).toBe(rows[0].left);
      expect(row.top).toBeGreaterThanOrEqual(rows[index].bottom);
    });
  });

  test("No date is on the right, and below the list on a narrow screen", async ({ page }) => {
    await openWeek(page);
    const list = (await page.getByRole("region", { name: "Week" }).boundingBox())!;
    const right = (await week(page, "none").boundingBox())!;
    expect(right.x).toBeGreaterThan(list.x + list.width);
    expect(right.y).toBe(list.y);
    await page.setViewportSize({ width: 1024, height: 768 });
    const above = (await page.getByRole("region", { name: "Week" }).boundingBox())!;
    const below = (await week(page, "none").boundingBox())!;
    expect(below.x).toBe(above.x);
    expect(below.y).toBeGreaterThan(above.y + above.height);
  });

  test("fits a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await showCalendar(page, () => ({ events: EVENTS }));
    await openWeek(page);
    await expect(events(page)).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

test.describe("the chat", () => {
  type Sent = { calendarTimeZone: string | null; history: { withCalendar?: true }[] };

  /** Answer each question with words only. */
  const answerChat = async (page: Page, calendarProblem: () => string | null) => {
    const sent: Sent[] = [];
    await page.route("**/api/boards/1/chat", async (route) => {
      sent.push(route.request().postDataJSON());
      const reply = `Answer ${sent.length}`;
      await route.fulfill({
        json: { reply, board: null, previous: null, calendarProblem: calendarProblem() },
      });
    });
    return sent;
  };

  test("says what the AI sees, for each position of the switches", async ({ page }) => {
    await openSeedBoard(page);
    await expect(tasks(page)).toHaveCount(12);
    await openChat(page);
    const all = "The AI sees your cards, your Linear tasks and your busy and free hours (times only).";
    await expect(sight(page)).toHaveText(all);
    await toggle(page).uncheck();
    await expect(sight(page)).toHaveText(
      "The AI sees your cards and your busy and free hours (times only)."
    );
    await calendar(page).uncheck();
    await expect(sight(page)).toHaveText("The AI sees your cards.");
    await toggle(page).check();
    await expect(sight(page)).toHaveText("The AI sees your cards and your Linear tasks.");
    await calendar(page).check();
    await expect(sight(page)).toHaveText(all);
  });

  test("sends the time zone only when the switch is on, and never an event", async ({
    page,
  }) => {
    await showCalendar(page, () => ({ events: EVENTS }));
    await openWeek(page);
    await expect(events(page)).toHaveCount(4);
    const sent = await answerChat(page, () => null);
    await ask(page, "With");
    await expect(page.getByText("Answer 1")).toBeVisible();
    await ask(page, "With again");
    await expect(page.getByText("Answer 2")).toBeVisible();
    expect(sent[1].calendarTimeZone).toBe("Europe/Rome");
    expect(sent[1].history).toEqual([
      { role: "user", content: "With", withCalendar: true },
      { role: "assistant", content: "Answer 1", withCalendar: true },
    ]);

    // An earlier answer may repeat busy hours, so it is not sent any more.
    await calendar(page).uncheck();
    await ask(page, "Without");
    await expect(page.getByText("Answer 3")).toBeVisible();
    expect(sent[2].calendarTimeZone).toBeNull();
    expect(sent[2].history).toEqual([]);
    expect(JSON.stringify(sent)).not.toMatch(/Bread fair|Invented meeting|Night baking/);
  });

  test("says clearly that the calendar is missing, and still works", async ({ page }) => {
    await showCalendar(page, () => ({ problems: [PROBLEM] }));
    await openWeek(page);
    await openChat(page);
    await expect(sight(page)).toHaveText("The AI sees your cards.");
    await expect(
      panel(page).getByText(`It does not get your calendar. ${PROBLEM}`)
    ).toBeVisible();
    await aiChanges(
      page,
      (board) => {
        board.cards["card-1"].dueDate = "2027-01-01";
      },
      PROBLEM
    );
    await ask(page, "Move it to Friday");
    await expect(week(page, "2027-01-01").getByTestId("card-card-1")).toBeVisible();
    await expect(
      panel(page).getByText(`Answered without your calendar. ${PROBLEM}`)
    ).toBeVisible();
  });

  test("notices a calendar that stops answering after it was loaded", async ({ page }) => {
    let problem: string | null = null;
    await showCalendar(page, () => ({ events: EVENTS, problems: problem ? [problem] : [] }));
    await openWeek(page);
    await answerChat(page, () => problem);
    await openChat(page);
    await expect(sight(page)).toContainText("busy and free hours");
    problem = PROBLEM;
    await ask(page, "Am I free?");
    await expect(
      panel(page).getByText(`Answered without your calendar. ${PROBLEM}`)
    ).toBeVisible();
    await expect(sight(page)).toHaveText("The AI sees your cards.");
    problem = null;
    await ask(page, "And now?");
    await expect(sight(page)).toContainText("busy and free hours");
  });
});
