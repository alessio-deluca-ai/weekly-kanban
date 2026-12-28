import { expect, test } from "@playwright/test";
import { column, openCard, openSeedBoard, card } from "./helpers";

test("creates a board, keeps its cards separate, renames and deletes it", async ({ page }) => {
  await openSeedBoard(page);
  await expect(card(page, "card-1")).toBeVisible();
  await page.getByRole("link", { name: "All boards" }).click();

  await page.getByLabel("New board name").fill("Launch");
  await page.getByRole("button", { name: "Create board" }).click();
  await expect(page.getByRole("heading", { name: "Launch", exact: true })).toBeVisible();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
  await expect(page.locator('[data-testid^="card-"]')).toHaveCount(0);

  const backlog = column(page, "col-backlog");
  await backlog.getByRole("button", { name: "Add a card" }).click();
  await backlog.getByPlaceholder("Card title").fill("Only on Launch");
  const saved = page.waitForResponse(
    (response) => response.request().method() === "PUT" && response.ok()
  );
  await backlog.getByRole("button", { name: "Add card", exact: true }).click();
  await saved;

  // A refresh stays on the same board.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Launch", exact: true })).toBeVisible();
  await expect(backlog.getByText("Only on Launch")).toBeVisible();

  await page.goBack();
  await page.getByRole("link", { name: "My board" }).click();
  await expect(page.locator('[data-testid^="card-"]')).toHaveCount(8);
  await expect(page.getByText("Only on Launch")).toHaveCount(0);

  await page.getByRole("link", { name: "All boards" }).click();
  await page.getByRole("button", { name: "Rename Launch" }).click();
  await page.getByLabel("Board name", { exact: true }).fill("Launch day");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Launch day" }).click();
  await expect(page.getByRole("heading", { name: "Launch day" })).toBeVisible();
  await expect(backlog.getByText("Only on Launch")).toBeVisible();

  await page.getByRole("link", { name: "All boards" }).click();
  await page.getByRole("button", { name: "Delete Launch day" }).click();
  await page.getByRole("button", { name: "Delete board" }).click();
  await expect(page.getByRole("link", { name: "Launch" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("link", { name: "My board" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Launch" })).toHaveCount(0);
});

test("a board that does not exist leads back to the list", async ({ page }) => {
  await openSeedBoard(page);
  await page.goto("/#/boards/9999");
  await expect(page.getByText("Could not load your board.")).toBeVisible();
  await page.getByRole("link", { name: "All boards" }).click();
  await expect(page.getByRole("heading", { name: "Your boards" })).toBeVisible();
});

test("long names fit on a phone", async ({ page }) => {
  await openSeedBoard(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const name = "W".repeat(100);
  const created = await page.request.post("/api/boards", { data: { name } });
  const { id } = await created.json();
  const url = `/api/boards/${id}`;
  const { board } = await (await page.request.get(url)).json();
  board.cards["card-long"] = { id: "card-long", title: name, details: name };
  board.columns[0].cardIds.push("card-long");
  expect((await page.request.put(url, { data: board })).ok()).toBeTruthy();

  const pageWidth = () =>
    page.evaluate(() => document.documentElement.scrollWidth);
  await page.goto("/#");
  await expect(
    page.getByRole("button", { name: `Delete ${name}` })
  ).toBeInViewport({ ratio: 1 });
  expect(await pageWidth()).toBe(390);

  await page.getByRole("link", { name }).click();
  const panel = await openCard(page, "card-long");
  await expect(panel.getByRole("button", { name: "Delete" })).toBeInViewport({ ratio: 1 });
  expect(await panel.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)).toBe(0);
  expect(await pageWidth()).toBe(390);
  await page.request.delete(url);
});
