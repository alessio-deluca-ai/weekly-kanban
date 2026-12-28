import { expect, test, type Page } from "@playwright/test";
import type { LinearBoardData } from "../src/lib/api";

const RED = "rgb(255, 107, 107)";

const signIn = async (page: Page) => {
  const login = await page.request.post("/api/login", {
    data: { username: "user", password: "password" },
  });
  expect(login.ok()).toBeTruthy();
};
const openLinear = async (page: Page) => {
  await signIn(page);
  await page.goto("/#/linear");
};
const column = (page: Page, name: string) => page.getByRole("region", { name });
const task = (page: Page, id: string) => page.getByTestId(`task-${id}`);

/** A board of invented tasks, each due on the given day. */
const dueOn = (...days: string[]): LinearBoardData => ({
  demo: false,
  columns: [
    {
      title: "Todo",
      tasks: days.map((dueDate) => ({
        identifier: dueDate,
        title: `Due on ${dueDate}`,
        url: "https://linear.app/test/issue/TST-1",
        priorityLabel: "High",
        dueDate,
      })),
    },
  ],
});

test("opens from the board list and shows the tasks by status", async ({ page }) => {
  await signIn(page);
  await page.goto("/");
  const item = page.getByRole("listitem").filter({ hasText: "Linear" });
  await expect(item.getByText("Read-only")).toBeVisible();
  await item.getByRole("link", { name: "Linear" }).click();

  await expect(page.getByRole("heading", { name: "Linear", exact: true })).toBeVisible();
  await expect(page.getByText("Read-only")).toBeVisible();
  await expect(page.getByText("Demo mode: these tasks are invented.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Triage",
    "Backlog",
    "Todo",
    "In Progress",
    "In Review",
  ]);
  await expect(page.locator('[data-testid^="task-"]')).toHaveCount(12);
  await expect(column(page, "Todo").locator('[data-testid^="task-"]')).toHaveCount(4);
  await expect(task(page, "DEMO-5")).toContainText("DEMO-5");
  await expect(task(page, "DEMO-5")).toContainText("Order flour for the next month");
  await expect(task(page, "DEMO-5")).toContainText("Urgent");
  await expect(task(page, "DEMO-5")).toContainText("Due ");
});

test("late dates are red, the others are not", async ({ page }) => {
  await openLinear(page);
  await expect(task(page, "DEMO-6").getByText(/^Late: /)).toHaveCSS("color", RED);
  await expect(task(page, "DEMO-5").getByText(/^Due /)).not.toHaveCSS("color", RED);
});

test("a click opens the task in Linear in a new tab", async ({ page, context }) => {
  await context.route("https://linear.app/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "Linear" })
  );
  await openLinear(page);
  const opened = context.waitForEvent("page");
  await task(page, "DEMO-5").click();
  await expect(await opened).toHaveURL("https://linear.app/demo/issue/DEMO-5");
  await expect(page).toHaveURL(/#\/linear$/);
});

test("refresh loads the tasks again, and nothing else does", async ({ page }) => {
  let requests = 0;
  let title = "First title";
  await page.route("**/api/linear", async (route) => {
    requests += 1;
    const board = dueOn("2030-01-01");
    board.columns[0].tasks[0].title = title;
    await route.fulfill({ json: board });
  });
  await page.clock.install({ time: new Date("2026-12-28T10:00:00") });
  await openLinear(page);
  await expect(page.getByText("First title")).toBeVisible();
  await expect(page.getByText(/Last update: 10:00:/)).toBeVisible();

  title = "Second title";
  await page.clock.runFor("01:00:00");
  await expect(page.getByText("First title")).toBeVisible();
  expect(requests).toBe(1);

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByText("Second title")).toBeVisible();
  await expect(page.getByText(/Last update: 11:00:/)).toBeVisible();
  expect(requests).toBe(2);
});

test("nothing can be dragged, added, edited or deleted", async ({ page }) => {
  await openLinear(page);
  const card = task(page, "DEMO-5");
  await expect(card).toBeVisible();
  const before = await page.getByRole("main").innerText();
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  const start = (await card.boundingBox())!;
  const end = (await column(page, "In Progress").boundingBox())!;
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + 200, { steps: 12 });
  // Nothing follows the mouse, neither from the app nor from the browser.
  expect(await card.boundingBox()).toEqual(start);
  await expect(page.locator('[data-testid^="task-"]')).toHaveCount(12);
  await page.mouse.up();
  expect(await page.getByRole("main").innerText()).toBe(before);
  expect(requests).toEqual([]);

  await expect(card).toHaveAttribute("draggable", "false");
  await expect(page.locator("[aria-roledescription]")).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
  await expect(page.locator("input, textarea, select")).toHaveCount(0);
});

test("the AI chat is not available", async ({ page }) => {
  await openLinear(page);
  await expect(task(page, "DEMO-5")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask AI" })).toHaveCount(0);
  await expect(page.getByText("AI assistant")).toHaveCount(0);
  for (const path of ["/api/linear/chat", "/api/boards/linear/chat"]) {
    const answer = await page.request.post(path, {
      data: { question: "What is next?", history: [] },
    });
    expect(answer.ok()).toBeFalsy();
  }
});

for (const message of [
  "LINEAR_API_KEY is not set. Add it to .env and start the app again.",
  "Linear did not accept the key. Check LINEAR_API_KEY in .env.",
  "Linear is not answering. Please try again later.",
  "Linear is getting too many requests. Please try again in a few minutes.",
]) {
  test(`shows "${message}", and the other boards still open`, async ({ page }) => {
    await page.route("**/api/linear", (route) =>
      route.fulfill({ status: 502, json: { detail: message } })
    );
    await openLinear(page);
    await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
    await page.getByRole("link", { name: "All boards" }).click();
    await page.getByRole("link", { name: "My board" }).click();
    await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
  });
}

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

    test("a task due today is not red, one due yesterday is", async ({ page }) => {
      await page.clock.setFixedTime(new Date(time));
      await page.route("**/api/linear", (route) =>
        route.fulfill({ json: dueOn("2026-12-27", "2026-12-28") })
      );
      await openLinear(page);
      const today = task(page, "2026-12-28").getByText("Due 28 Dec 2026", { exact: true });
      await expect(today).toBeVisible();
      await expect(today).not.toHaveCSS("color", RED);
      await expect(
        task(page, "2026-12-27").getByText("Late: 27 Dec 2026")
      ).toHaveCSS("color", RED);
    });
  });
}
