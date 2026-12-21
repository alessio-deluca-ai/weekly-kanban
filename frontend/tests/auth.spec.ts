import { expect, test, type Page } from "@playwright/test";

const boards = (page: Page) => page.getByRole("heading", { name: "Your boards" });

const signIn = async (page: Page, password: string) => {
  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

test("logs in, stays logged in after a refresh, and logs out", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(boards(page)).toHaveCount(0);

  await signIn(page, "password");
  await expect(boards(page)).toBeVisible();

  await page.reload();
  await expect(boards(page)).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByLabel("Username")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(boards(page)).toHaveCount(0);
});

test("rejects a bad login", async ({ page }) => {
  await page.goto("/");
  await signIn(page, "wrong");
  await expect(page.getByText("Incorrect username or password.")).toBeVisible();
  await expect(boards(page)).toHaveCount(0);
});
