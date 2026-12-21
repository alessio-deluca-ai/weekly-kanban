import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

export const seedBoard = JSON.parse(
  readFileSync(
    path.join(__dirname, "../../backend/app/seed_board.json"),
    "utf8"
  )
);

export const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);
export const card = (page: Page, id: string) => page.getByTestId(`card-${id}`);

export const waitForSave = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/boards/1") &&
      response.request().method() === "PUT" &&
      response.status() === 204
  );

export const saveThenReload = async (page: Page, change: () => Promise<void>) => {
  const saved = waitForSave(page);
  await change();
  await saved;
  await page.reload();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
};

export const drag = async (page: Page, from: Locator, to: Locator) => {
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

/** Sign in, reset the shared board to the demo board, and open it. */
export const openSeedBoard = async (page: Page) => {
  const login = await page.request.post("/api/login", {
    data: { username: "user", password: "password" },
  });
  expect(login.ok()).toBeTruthy();
  const reset = await page.request.put("/api/boards/1", { data: seedBoard });
  expect(reset.ok()).toBeTruthy();
  await page.goto("/#/boards/1");
};
