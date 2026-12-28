import { expect, test, type Page } from "@playwright/test";
import type { BoardData } from "../src/lib/kanban";
import {
  aiChanges,
  ask,
  card,
  dragOnto,
  editCard,
  openChat,
  openCard,
  openSeedBoard,
  seedBoard,
  stored,
  tasks,
  toggle,
  waitForSave,
} from "./helpers";

test.use({ viewport: { width: 1440, height: 2000 } });

const undo = (page: Page) => page.getByRole("button", { name: "Undo AI change" });
const panel = (page: Page) => page.getByRole("complementary", { name: "AI assistant" });

test.describe("what the AI sees", () => {
  // calendar.spec.ts has the tests with a calendar.
  test.beforeEach(({ page }) =>
    page.route("**/api/calendar/status", (route) =>
      route.fulfill({ json: { isSetUp: false } })
    )
  );

  test("the panel and the question follow the Linear switch", async ({ page }) => {
    await openSeedBoard(page);
    await expect(tasks(page)).toHaveCount(12);
    const sent: { linear: boolean; history: { content: string }[] }[] = [];
    await page.route("**/api/boards/1/chat", async (route) => {
      sent.push(route.request().postDataJSON());
      const reply = `Answer ${sent.length}`;
      await route.fulfill({ json: { reply, board: null, previous: null } });
    });
    const said = () => sent.at(-1)!.history.map(({ content }) => content);
    const both = panel(page).getByText("The AI sees your cards and your Linear tasks.", {
      exact: true,
    });
    const cardsOnly = panel(page).getByText("The AI sees your cards.", { exact: true });

    await openChat(page);
    await expect(both).toBeVisible();
    await ask(page, "With Linear");
    await expect(page.getByText("Answer 1")).toBeVisible();
    expect(sent[0].linear).toBe(true);

    // An earlier answer may repeat Linear tasks, so it is not sent any more.
    await toggle(page).uncheck();
    await expect(cardsOnly).toBeVisible();
    await expect(both).toHaveCount(0);
    await ask(page, "Without Linear");
    await expect(page.getByText("Answer 2")).toBeVisible();
    expect(sent[1].linear).toBe(false);
    expect(said()).toEqual([]);
    await ask(page, "Still without");
    await expect(page.getByText("Answer 3")).toBeVisible();
    expect(said()).toEqual(["Without Linear", "Answer 2"]);

    await toggle(page).check();
    await expect(both).toBeVisible();
    await ask(page, "With again");
    await expect(page.getByText("Answer 4")).toBeVisible();
    expect(said()).toHaveLength(6);
    // The page never sends the tasks: the server reads them itself.
    expect(JSON.stringify(sent)).not.toMatch(/DEMO-|flour/);
  });

  test("only my cards if there is no key", async ({ page }) => {
    await page.route("**/api/linear/status", (route) =>
      route.fulfill({ json: { isSetUp: false } })
    );
    await openSeedBoard(page);
    await openChat(page);
    await expect(
      panel(page).getByText("The AI sees your cards.", { exact: true })
    ).toBeVisible();
  });
});

test.describe("Undo", () => {
  const before: BoardData = structuredClone(seedBoard);
  before.cards["card-1"].dueDate = "2099-01-15";
  before.cards["card-3"].dueDate = "2099-02-01";

  /** Titles, details, dates, a column, the order, and a new card. */
  const changeEverything = (board: BoardData) => {
    board.columns[0].title = "Ideas";
    board.columns[0].cardIds.reverse();
    board.cards["card-1"] = { id: "card-1", title: "Changed", details: "New" };
    board.columns[1].cardIds = [];
    board.columns[4].cardIds.unshift("card-3");
    board.cards["card-3"].dueDate = "2099-12-31";
    board.cards["card-ai"] = { id: "card-ai", title: "Added", details: "" };
    board.columns[2].cardIds.push("card-ai");
  };

  test.beforeEach(async ({ page }) => {
    await openSeedBoard(page);
    await page.request.put("/api/boards/1", { data: before });
    await page.reload();
    await expect(tasks(page)).toHaveCount(12);
    await expect(undo(page)).toHaveCount(0);
    await aiChanges(page, changeEverything);
    await ask(page, "Change it all");
    await expect(card(page, "card-ai")).toBeVisible();
    await expect(undo(page)).toBeVisible();
  });

  test("brings the board back exactly as it was", async ({ page }) => {
    await undo(page).click();
    await expect(card(page, "card-ai")).toHaveCount(0);
    await expect(undo(page)).toHaveCount(0);
    expect(await stored(page)).toEqual(before);
    const check = async () => {
      await expect(card(page, "card-1").getByText("Due 15 Jan 2099")).toBeVisible();
      await expect(card(page, "card-3").getByText("Due 1 Feb 2099")).toBeVisible();
      await expect(page.getByLabel("Column title").first()).toHaveValue("Backlog");
      const ids = await page
        .locator('[data-testid^="card-"]')
        .evaluateAll((items) => items.map((item) => item.getAttribute("data-testid")));
      expect(ids).toEqual(
        before.columns.flatMap(({ cardIds }) => cardIds.map((id) => `card-${id}`))
      );
    };
    await check();
    await page.reload();
    await check();
  });

  test("works in the week too", async ({ page }) => {
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await undo(page).click();
    await expect(undo(page)).toHaveCount(0);
    await expect.poll(() => stored(page)).toEqual(before);
  });

  for (const [what, change] of [
    ["an edit", (page: Page) => editCard(page, "card-2", { Title: "By hand" })],
    ["a move with the menu", async (page: Page) => {
      await (await openCard(page, "card-2")).getByLabel("Column").selectOption("Done");
    }],
    ["a move", (page: Page) => dragOnto(page, card(page, "card-2"), card(page, "card-6"))],
    ["a new column title", async (page: Page) => {
      await page.getByLabel("Column title").last().fill("Finished");
      await page.keyboard.press("Enter");
    }],
    ["a date in the week", async (page: Page) => {
      await page.getByRole("button", { name: "Week", exact: true }).click();
      // It is over No date, where the card is.
      await page.getByRole("button", { name: "Hide AI assistant" }).click();
      await dragOnto(
        page,
        card(page, "card-2"),
        page.locator('[data-testid^="week-2"]').last()
      );
    }],
  ] as const) {
    test(`is not offered any more after ${what} by hand`, async ({ page }) => {
      const saved = waitForSave(page);
      await change(page);
      await saved;
      await expect(undo(page)).toHaveCount(0);
    });
  }

  test("does not lose a change made in another tab", async ({ page }) => {
    const later = await stored(page);
    later.cards["card-2"].title = "From another tab";
    await page.request.put("/api/boards/1", { data: later });
    await undo(page).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "could not be undone" })
    ).toBeVisible();
    await expect(page.getByText("From another tab")).toBeVisible();
    expect(await stored(page)).toEqual(later);
  });

  test("stays after an answer that changes nothing", async ({ page }) => {
    await page.route("**/api/boards/1/chat", (route) =>
      route.fulfill({ json: { reply: "Only words.", board: null, previous: null } })
    );
    await ask(page, "Hello");
    await expect(page.getByText("Only words.")).toBeVisible();
    await undo(page).click();
    await expect.poll(() => stored(page)).toEqual(before);
  });
});
