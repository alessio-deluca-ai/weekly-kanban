import { expect, test } from "@playwright/test";
import { aiChanges, ask, card, column, drag, openChat, openSeedBoard, seedBoard } from "./helpers";

test.beforeEach(({ page }) => openSeedBoard(page));

test("shows the AI's change without a refresh, read-only until then", async ({
  page,
}) => {
  const board = structuredClone(seedBoard);
  board.columns[0].cardIds.push("card-ai");
  board.cards["card-ai"] = { id: "card-ai", title: "From the AI", details: "Hi" };

  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/boards/1/chat", async (route) => {
    await released;
    await route.fulfill({ json: { reply: "I added a card.", board, previous: seedBoard } });
  });

  // Before the question, as its answer is held back and dragging waits for all answers.
  await page.waitForLoadState("networkidle");
  await ask(page, "Add a card");
  await expect(page.getByText("Thinking...")).toBeVisible();

  await drag(page, card(page, "card-1"), column(page, "col-review"));
  await expect(
    column(page, "col-backlog").getByTestId("card-card-1")
  ).toBeVisible();

  release();
  await expect(page.getByText("I added a card.")).toBeVisible();
  await expect(
    column(page, "col-backlog").getByText("From the AI")
  ).toBeVisible();

  await drag(page, card(page, "card-1"), column(page, "col-review"));
  await expect(
    column(page, "col-review").getByTestId("card-card-1")
  ).toBeVisible();
});

test("can be hidden and shown, keeping the messages", async ({ page }) => {
  await page.route("**/api/boards/1/chat", (route) =>
    route.fulfill({ json: { reply: "Hello there.", board: null } })
  );
  await openChat(page);
  await page.getByLabel("Message", { exact: true }).fill("Hello");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Hello there.")).toBeVisible();

  await page.getByRole("button", { name: "Hide AI assistant" }).click();
  await expect(page.getByText("Hello there.")).toHaveCount(0);
  await openChat(page);
  await expect(page.getByText("Hello there.")).toBeVisible();
});

test("is closed at first, over the page, and each board remembers it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const chat = page.getByRole("complementary", { name: "AI assistant" });
  const last = column(page, "col-done");
  await expect(card(page, "card-1")).toBeVisible();
  await expect(chat).toHaveCount(0);
  const before = await last.boundingBox();
  await openChat(page);
  await expect(chat).toBeVisible();
  expect(await last.boundingBox()).toEqual(before);
  await page.reload();
  await expect(chat).toBeVisible();

  const other = await page.request.post("/api/boards", { data: { name: "Other" } });
  const { id } = await other.json();
  await page.goto(`/#/boards/${id}`);
  await expect(page.getByRole("heading", { name: "Other" })).toBeVisible();
  await expect(chat).toHaveCount(0);
  await page.request.delete(`/api/boards/${id}`);

  await page.goto("/#/boards/1");
  await expect(chat).toBeVisible();
  await page.getByRole("button", { name: "Hide AI assistant" }).click();
  await page.reload();
  await expect(card(page, "card-1")).toBeVisible();
  await expect(chat).toHaveCount(0);
});

test("fits a phone screen and starts hidden", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(card(page, "card-1")).toBeVisible();
  await expect(page.getByLabel("Message", { exact: true })).toHaveCount(0);

  await openChat(page);
  await expect(page.getByRole("button", { name: "Send" })).toBeInViewport();
  const box = await page.getByRole("complementary").boundingBox();
  expect(box).toEqual({ x: 0, y: 0, width: 390, height: 844 });
});

test("the real AI adds a card that is still there after a refresh @live", async ({
  page,
}) => {
  await ask(page, 'Add a card titled "Book venue" to Backlog.');
  const added = column(page, "col-backlog").getByRole("heading", {
    name: "Book venue",
  });
  await expect(added).toBeVisible({ timeout: 45_000 });
  await page.reload();
  await expect(added).toBeVisible();
  await expect(page.locator('[data-testid^="card-"]')).toHaveCount(9);
});

test("Tab goes on after Send is pressed with the keyboard", async ({ page }) => {
  await aiChanges(page, () => {});
  await openChat(page);
  await page.getByLabel("Message", { exact: true }).fill("Hello");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Send" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Changed.")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Message", { exact: true })).toBeFocused();
});
