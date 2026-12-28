import { expect, test, type Page } from "@playwright/test";
import type { WeekPlan } from "../src/lib/api";
import type { BoardData } from "../src/lib/kanban";
import {
  aiChanges,
  ask,
  calendar,
  card,
  editCard,
  invented,
  openCard,
  openSeedBoard,
  RED,
  seedBoard,
  showTasks,
  stored,
  toggle,
} from "./helpers";

test.use({ viewport: { width: 1600, height: 1200 }, timezoneId: "Europe/Rome" });

const week = (page: Page, place: string) => page.getByTestId(`week-${place}`);
const panel = (page: Page) => page.getByRole("complementary", { name: "Plan my week" });
const row = (page: Page, id: string) => page.getByTestId(`proposal-${id}`);
const start = (page: Page) => page.getByRole("button", { name: "Plan my week" });
const undo = (page: Page) => page.getByRole("button", { name: "Undo plan" });
const accept = (page: Page, id: string) =>
  row(page, id).getByRole("button", { name: "Accept" });
const day = (page: Page, id: string) => row(page, id).getByLabel(/^Day for/);
const size = (page: Page, id: string) => row(page, id).getByLabel(/^Size of/);

// Wednesday, in a week that crosses the new year.
const NOW = "2026-12-30T10:00:00+01:00";
const [WED, THU, FRI, SAT, SUN] = [
  "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
];
const DATES: Record<string, string> = {
  "card-1": "2026-12-01", // Late
  "card-4": THU,
  "card-7": WED, // Done
}; // card-5 is of next week. The others have no date.

/** Two cards on a Thursday with 2 h of free time, where a card of 1 h already is. */
const PLAN: WeekPlan = {
  problems: null,
  proposals: [
    { cardId: "card-1", day: THU, reason: "It is late.", size: "small" },
    { cardId: "card-2", day: THU, reason: "It helps card one.", size: "medium" },
    { cardId: "card-3", day: FRI, reason: "The menu needs it.", size: "large" },
    { cardId: "card-6", day: null, reason: "It can wait.", size: "small" },
  ],
  planned: [
    { id: "card-4", title: "Refine status language", isLinear: false, day: THU, size: "medium" },
    { id: "TST-1", title: "Invented task", isLinear: true, day: SAT, size: "large" },
  ],
  days: [
    { day: WED, minutes: 390 },
    { day: THU, minutes: 120 },
    { day: FRI, minutes: 540 },
    { day: SAT, minutes: 540 },
    { day: SUN, minutes: 0 },
  ],
};

type Asked = { monday: string; today: string; linear: boolean; calendar: boolean };

/** Answer like the server, and keep what was asked. */
const answerPlan = async (page: Page, answer: (asked: Asked) => WeekPlan = () => PLAN) => {
  const asked: Asked[] = [];
  await page.route("**/api/boards/1/plan", async (route) => {
    asked.push(route.request().postDataJSON());
    await route.fulfill({ json: answer(asked.at(-1)!) });
  });
  return asked;
};

const openWeek = async (page: Page) => {
  await page.clock.install({ time: new Date(NOW) });
  await showTasks(page, () => [
    invented({ identifier: "TST-1", title: "Invented task", dueDate: SAT }),
  ]);
  await openSeedBoard(page);
  const board: BoardData = structuredClone(seedBoard);
  for (const [id, dueDate] of Object.entries({ ...DATES, "card-5": "2027-01-05" })) {
    board.cards[id].dueDate = dueDate;
  }
  expect((await page.request.put("/api/boards/1", { data: board })).ok()).toBeTruthy();
  await page.reload();
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await expect(card(page, "card-1")).toBeVisible();
  return board;
};

const openList = async (page: Page, answer?: (asked: Asked) => WeekPlan) => {
  const asked = await answerPlan(page, answer);
  const board = await openWeek(page);
  await start(page).click();
  await expect(row(page, "card-1")).toBeVisible();
  return { board, asked };
};

const hours = (page: Page, place: string) =>
  week(page, place).locator("dd").allTextContents();

test.describe("the list", () => {
  test("shows the card, day, reason and size, in place of No date and the chat", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("chat-1", "open"));
    const { asked } = await openList(page);
    expect(asked).toEqual([
      { monday: "2026-12-28", today: WED, timeZone: "Europe/Rome", linear: true, calendar: true },
    ]);
    const first = row(page, "card-1");
    await expect(first).toContainText("Align roadmap themes");
    await expect(first).toContainText("Late: 1 Dec");
    await expect(first).toContainText("Thu 31 Dec: It is late.");
    await expect(day(page, "card-1")).toHaveValue(THU);
    await expect(size(page, "card-1")).toHaveValue("small");
    await expect(row(page, "card-6")).toContainText("Not this week: It can wait.");
    await expect(page.getByTestId("planned-TST-1")).toContainText(
      "Sat 2 Jan: Invented task (Linear TST-1)"
    );
    await expect(page.getByRole("button", { name: "Accept all" })).toHaveCount(0);
    await expect(page.getByRole("complementary", { name: "AI assistant" })).toHaveCount(0);
    await expect(week(page, "none")).toHaveCount(0);
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await expect(page.getByRole("complementary", { name: "AI assistant" })).toBeVisible();
    await expect(week(page, "none")).toBeVisible();
  });

  test("offers only days from today on, and Not this week has no Accept", async ({ page }) => {
    await openList(page);
    await expect(day(page, "card-1").locator("option")).toHaveText([
      "Wed 30 Dec", "Thu 31 Dec", "Fri 1 Jan", "Sat 2 Jan", "Sun 3 Jan", "Not this week",
    ]);
    await expect(accept(page, "card-6")).toHaveCount(0);
    await day(page, "card-6").selectOption(SAT);
    await expect(accept(page, "card-6")).toBeVisible();
    await day(page, "card-6").selectOption("Not this week");
    await expect(accept(page, "card-6")).toHaveCount(0);
  });

  test("changes nothing until Accept, whatever I choose", async ({ page }) => {
    const changes: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" && !request.url().endsWith("/plan")) {
        changes.push(request.url());
      }
    });
    const { board } = await openList(page);
    const before = changes.length;
    await day(page, "card-2").selectOption(FRI);
    await size(page, "card-2").selectOption("large");
    await row(page, "card-3").getByRole("button", { name: "Refuse" }).click();
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await expect(panel(page)).toHaveCount(0);
    expect(changes).toHaveLength(before);
    expect(await stored(page)).toEqual(board);
    await expect(undo(page)).toHaveCount(0);
  });

  test("locks the board and the switches while it is open", async ({ page }) => {
    await openList(page);
    const details = await openCard(page, "card-4");
    await expect(details.getByText("In Progress")).toBeVisible();
    await expect(details.getByRole("button", { name: /Edit|Delete|Remove/ })).toHaveCount(0);
    await expect(details.locator("input, select")).toHaveCount(0);
    await page.keyboard.press("Escape");
    for (const name of ["Week before", "Week after", "Refresh", "Board"]) {
      await expect(page.getByRole("button", { name, exact: true })).toBeDisabled();
    }
    await expect(toggle(page)).toBeDisabled();
    await expect(calendar(page)).toBeDisabled();
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await openCard(page, "card-2");
    await expect(details.getByRole("button", { name: "Edit" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(toggle(page)).toBeEnabled();
  });

  test("fits a phone, with the hours in the list", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await answerPlan(page);
    await page.addInitScript(() => localStorage.setItem("view-1", "week"));
    await openWeek(page);
    await start(page).click();
    await expect(panel(page).getByText("Thu 31 Dec: free 2 h, planned 2 h 30 min")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

test.describe("the sums", () => {
  test("show free and planned hours next to each day that is not over", async ({ page }) => {
    await openList(page);
    expect(await hours(page, "2026-12-29")).toEqual([]);
    expect(await hours(page, WED)).toEqual(["6 h 30 min", "0 h"]);
    expect(await hours(page, THU)).toEqual(["2 h", "2 h 30 min"]);
    expect(await hours(page, FRI)).toEqual(["9 h", "2 h"]);
    expect(await hours(page, SAT)).toEqual(["9 h", "2 h"]);
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await expect(week(page, THU).locator("dd")).toHaveCount(0);
  });

  test("mark what doesn't fit, but keep it and its Accept", async ({ page }) => {
    await openList(page);
    const mark = row(page, "card-2").getByText("Doesn't fit: Thu 31 Dec is too full");
    await expect(mark).toBeVisible();
    await expect(mark).toHaveCSS("color", RED);
    await expect(accept(page, "card-2")).toBeEnabled();
    await expect(panel(page).getByText(/^Doesn't fit/)).toHaveCount(1);
  });

  test("are done again for a new size, day or refusal", async ({ page }) => {
    await openList(page);
    const marks = panel(page).getByText(/^Doesn't fit/);
    await size(page, "card-2").selectOption("small");
    await expect(marks).toHaveCount(0);
    expect(await hours(page, THU)).toEqual(["2 h", "2 h"]);
    // Also the size of what already had a day.
    await page.getByTestId("planned-card-4").getByLabel(/^Size of/).selectOption("large");
    await expect(marks).toHaveCount(2);
    expect(await hours(page, THU)).toEqual(["2 h", "3 h"]);
    await day(page, "card-1").selectOption(FRI);
    await expect(marks).toHaveCount(1);
    expect(await hours(page, FRI)).toEqual(["9 h", "2 h 30 min"]);
    const refuse = row(page, "card-2").getByRole("button", { name: /^Refuse/ });
    await refuse.click();
    await expect(marks).toHaveCount(0);
    await expect(accept(page, "card-2")).toBeDisabled();
    expect(await hours(page, THU)).toEqual(["2 h", "2 h"]);
    await refuse.click();
    await expect(marks).toHaveCount(1);
  });
});

test.describe("the app's own words", () => {
  const time = (page: Page, id: string, text: string) =>
    expect(row(page, id).getByText(text, { exact: true })).toBeVisible();
  const use = (page: Page, id: string) =>
    row(page, id).getByRole("button", { name: /^Use / });

  test("say the free time, what is planned there, and what the card takes", async ({
    page,
  }) => {
    await openList(page);
    await time(page, "card-1", "Thu: 2 h free, 1 h already planned, this takes 30 min");
    await time(page, "card-2", "Thu: 2 h free, 1 h 30 min already planned, this takes 1 h");
    await time(page, "card-3", "Fri: 9 h free, this takes 2 h");
    await time(page, "card-6", "This takes 30 min");
    await day(page, "card-3").selectOption(WED);
    await size(page, "card-3").selectOption("medium");
    await time(page, "card-3", "Wed: 6 h 30 min free, this takes 1 h");
  });

  test("stand alone if the reason was removed", async ({ page }) => {
    const plan = structuredClone(PLAN);
    plan.proposals[2].reason = "";
    await openList(page, () => plan);
    await expect(row(page, "card-3").getByText("Fri 1 Jan", { exact: true }).first()).toBeVisible();
    await expect(row(page, "card-3").getByText("Fri 1 Jan:")).toHaveCount(0);
    await time(page, "card-3", "Fri: 9 h free, this takes 2 h");
  });

  test("offer the first day with room, which changes nothing before Accept", async ({
    page,
  }) => {
    const { board } = await openList(page);
    await expect(panel(page).getByRole("button", { name: /^Use / })).toHaveCount(1);
    await expect(use(page, "card-2")).toHaveText("Use Wed");
    await use(page, "card-2").click();
    await expect(day(page, "card-2")).toHaveValue(WED);
    await expect(panel(page).getByText(/^Doesn't fit/)).toHaveCount(0);
    await expect(use(page, "card-2")).toHaveCount(0);
    expect(await hours(page, WED)).toEqual(["6 h 30 min", "1 h"]);
    expect(await stored(page)).toEqual(board);
    await expect(undo(page)).toHaveCount(0);

    await accept(page, "card-2").click();
    await expect(row(page, "card-2")).toContainText("Accepted: Wed 30 Dec");
    board.cards["card-2"].dueDate = WED;
    expect(await stored(page)).toEqual(board);
  });

  test("say it when no day has room", async ({ page }) => {
    const plan = structuredClone(PLAN);
    for (const item of plan.days) {
      item.minutes = item.day === THU ? 120 : 0;
    }
    await openList(page, () => plan);
    await expect(row(page, "card-2").getByText("No room left this week")).toBeVisible();
    await expect(use(page, "card-2")).toHaveCount(0);
    await expect(accept(page, "card-2")).toBeEnabled();
    // Not for a card that fits.
    await expect(row(page, "card-1").getByText("No room left this week")).toHaveCount(0);
  });
});

test.describe("Accept and Undo", () => {
  test("Accept changes only the date of that card, and closing keeps it", async ({ page }) => {
    const { board } = await openList(page);
    await day(page, "card-2").selectOption(SAT);
    await accept(page, "card-2").click();
    await expect(row(page, "card-2")).toContainText("Accepted: Sat 2 Jan");
    await expect(week(page, SAT).getByTestId("card-card-2")).toBeVisible();
    board.cards["card-2"].dueDate = SAT;
    expect(await stored(page)).toEqual(board);
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await page.reload();
    await expect(week(page, SAT).getByTestId("card-card-2")).toBeVisible();
    expect(await stored(page)).toEqual(board);
  });

  test("Undo brings back all dates from before the list was opened", async ({ page }) => {
    const { board } = await openList(page);
    for (const id of ["card-1", "card-2", "card-3"]) {
      await accept(page, id).click();
      await expect(row(page, id)).toContainText("Accepted:");
    }
    expect((await stored(page)).cards["card-1"].dueDate).toBe(THU);
    await undo(page).click();
    await expect.poll(() => stored(page)).toEqual(board);
    await expect(undo(page)).toHaveCount(0);
    // The list is still open, and its proposals can be accepted again.
    await expect(panel(page).getByText("Accepted:")).toHaveCount(0);
    await accept(page, "card-3").click();
    await expect(row(page, "card-3")).toContainText("Accepted:");
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await undo(page).click();
    await expect.poll(() => stored(page)).toEqual(board);
  });

  test("Undo is not offered any more after a change by hand", async ({ page }) => {
    await openList(page);
    await accept(page, "card-3").click();
    await expect(undo(page)).toBeVisible();
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await editCard(page, "card-2", { Title: "By hand" });
    await expect(undo(page)).toHaveCount(0);
  });

  test("Undo of a plan goes back to before the plan, not before the chat", async ({ page }) => {
    await answerPlan(page);
    await openWeek(page);
    await aiChanges(page, (board) => {
      board.cards["card-2"].title = "From the chat";
    });
    await ask(page, "Rename it");
    await expect(page.getByRole("button", { name: "Undo AI change" })).toBeVisible();
    const before = await stored(page);
    await start(page).click();
    await accept(page, "card-3").click();
    await undo(page).click();
    await expect.poll(() => stored(page)).toEqual(before);
  });

  test("a change in another tab is not lost", async ({ page }) => {
    const { board } = await openList(page);
    board.cards["card-2"].title = "From another tab";
    await page.request.put("/api/boards/1", { data: board });
    await accept(page, "card-1").click();
    await expect(panel(page).getByRole("alert")).toContainText(
      "The board changed somewhere else, so the date was not changed."
    );
    await expect(row(page, "card-1")).toHaveCount(0);
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await expect(card(page, "card-2")).toContainText("From another tab");
    expect(await stored(page)).toEqual(board);
  });

  test("Linear tasks are never changed", async ({ page }) => {
    const { board } = await openList(page);
    const item = page.getByTestId("planned-TST-1");
    await expect(item.getByRole("button")).toHaveCount(0);
    await expect(item.getByLabel(/^Day for/)).toHaveCount(0);
    await item.getByLabel(/^Size of/).selectOption("small");
    await expect(week(page, SAT).getByTestId("task-TST-1")).toBeVisible();
    await expect(week(page, SAT).getByTestId("task-TST-1")).toContainText("Invented task");
    expect(await stored(page)).toEqual(board);
  });
});

test.describe("when something is missing", () => {
  test("switched off sources are not used, and the list says so", async ({ page }) => {
    const asked = await answerPlan(page);
    await openWeek(page);
    await toggle(page).uncheck();
    await calendar(page).uncheck();
    await start(page).click();
    await expect(
      panel(page).getByText("Planned without your Linear tasks: switched off.")
    ).toBeVisible();
    await expect(
      panel(page).getByText("Planned without your calendar: switched off.")
    ).toBeVisible();
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ linear: false, calendar: false });
  });

  test("nothing is said if everything is on", async ({ page }) => {
    await openList(page);
    await expect(panel(page).getByText(/^Planned without/)).toHaveCount(0);
  });

  const broken = (asked: Asked): WeekPlan =>
    asked.calendar
      ? {
          proposals: [],
          planned: [],
          days: [],
          problems: { linear: null, calendar: "Google Calendar is not answering." },
        }
      : PLAN;

  test("I can go on without what cannot be read", async ({ page }) => {
    const asked = await answerPlan(page, broken);
    await openWeek(page);
    await start(page).click();
    await expect(panel(page).getByRole("alert")).toHaveText(
      "Your calendar cannot be read. Google Calendar is not answering."
    );
    await expect(row(page, "card-1")).toHaveCount(0);
    await panel(page).getByRole("button", { name: "Go on without it" }).click();
    await expect(row(page, "card-1")).toBeVisible();
    await expect(
      panel(page).getByText("Planned without your calendar: not readable now.")
    ).toBeVisible();
    expect(asked.map(({ linear, calendar }) => [linear, calendar])).toEqual([
      [true, true],
      [true, false],
    ]);
  });

  test("or stop", async ({ page }) => {
    const asked = await answerPlan(page, broken);
    const board = await openWeek(page);
    await start(page).click();
    await panel(page).getByRole("button", { name: "Stop" }).click();
    await expect(panel(page)).toHaveCount(0);
    expect(asked).toHaveLength(1);
    expect(await stored(page)).toEqual(board);
  });

  test("no cards to plan gives a message", async ({ page }) => {
    // From the server itself, which has no key here, so asking the AI would fail.
    const board = await openWeek(page);
    for (const id of board.columns.slice(0, -1).flatMap(({ cardIds }) => cardIds)) {
      board.cards[id].dueDate = FRI;
    }
    await page.request.put("/api/boards/1", { data: board });
    await page.reload();
    await start(page).click();
    await expect(panel(page).getByRole("status")).toContainText("Nothing to plan");
  });

  test("an error of the AI is shown, and the board stays usable", async ({ page }) => {
    await openWeek(page);
    await start(page).click();
    await expect(panel(page).getByRole("alert")).toHaveText("ANTHROPIC_API_KEY is not set");
    await panel(page).getByRole("button", { name: "Close the plan" }).click();
    await editCard(page, "card-2", { Title: "Still usable" });
    await expect(card(page, "card-2")).toContainText("Still usable");
  });

  test("a week that is over cannot be planned, a later one can", async ({ page }) => {
    const asked = await answerPlan(page);
    await openWeek(page);
    await page.getByRole("button", { name: "Week before" }).click();
    await expect(start(page)).toBeDisabled();
    await page.getByRole("button", { name: "This week" }).click();
    await expect(start(page)).toBeEnabled();
    await page.getByRole("button", { name: "Week after" }).click();
    await start(page).click();
    await expect.poll(() => asked.at(-1)?.monday).toBe("2027-01-04");
  });
});
