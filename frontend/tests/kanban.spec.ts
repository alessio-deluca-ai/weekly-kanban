import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";

const seedBoard = JSON.parse(
  readFileSync(
    path.join(__dirname, "../../backend/app/seed_board.json"),
    "utf8"
  )
);

const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);
const card = (page: Page, id: string) => page.getByTestId(`card-${id}`);

const waitForSave = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/board") &&
      response.request().method() === "PUT" &&
      response.status() === 204
  );

const saveThenReload = async (page: Page, change: () => Promise<void>) => {
  const saved = waitForSave(page);
  await change();
  await saved;
  await page.reload();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
};

const drag = async (page: Page, from: Locator, to: Locator) => {
  const start = await from.boundingBox();
  const end = await to.boundingBox();
  if (!start || !end) {
    throw new Error("Unable to resolve drag coordinates.");
  }
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + 120, { steps: 12 });
  await page.mouse.up();
};

test.beforeEach(async ({ page }) => {
  const login = await page.request.post("/api/login", {
    data: { username: "user", password: "password" },
  });
  expect(login.ok()).toBeTruthy();
  const reset = await page.request.put("/api/board", { data: seedBoard });
  expect(reset.ok()).toBeTruthy();
  await page.goto("/");
});

test("loads the kanban board", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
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
  await expect(backlog.getByText("Added via e2e.")).toBeVisible();
});

test("edits a card", async ({ page }) => {
  await saveThenReload(page, async () => {
    await card(page, "card-1").getByRole("button", { name: /^edit/i }).click();
    await card(page, "card-1").getByLabel("Title").fill("Edited title");
    await card(page, "card-1").getByLabel("Details").fill("Edited details");
    await card(page, "card-1").getByRole("button", { name: "Save" }).click();
  });
  await expect(card(page, "card-1").getByText("Edited title")).toBeVisible();
  await expect(card(page, "card-1").getByText("Edited details")).toBeVisible();
});

test("moves a card between columns", async ({ page }) => {
  const review = column(page, "col-review");
  await expect(card(page, "card-1")).toBeVisible();
  await saveThenReload(page, () => drag(page, card(page, "card-1"), review));
  await expect(review.getByTestId("card-card-1")).toBeVisible();
  await expect(page.locator('[data-testid^="card-"]')).toHaveCount(8);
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
  await saveThenReload(page, () =>
    card(page, "card-1").getByRole("button", { name: /^delete/i }).click()
  );
  await expect(card(page, "card-2")).toBeVisible();
  await expect(card(page, "card-1")).toHaveCount(0);
});

test("dragging in the edit fields does not move the card", async ({ page }) => {
  const editing = card(page, "card-1");
  await editing.getByRole("button", { name: /^edit/i }).click();
  for (const label of ["Title", "Details"]) {
    await drag(page, editing.getByLabel(label), column(page, "col-review"));
    await expect(editing.getByLabel(label)).toBeVisible();
    await expect(
      column(page, "col-backlog").getByTestId("card-card-1")
    ).toBeVisible();
  }

  await editing.getByRole("button", { name: "Cancel" }).click();
  await drag(page, editing, column(page, "col-review"));
  await expect(
    column(page, "col-review").getByTestId("card-card-1")
  ).toBeVisible();
});
