/**
 * Takes the pictures of the README and the guide: node pictures/take.mjs
 *
 * Everything shown is invented. It runs a throwaway container in demo mode, with an empty
 * database, and asks the real AI, so it needs Docker, ffmpeg and ANTHROPIC_API_KEY in
 * ../.env. Best early in a week, as days that are over cannot be planned.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, expect } from "@playwright/test";

const ROOT = path.join(import.meta.dirname, "../..");
const DOCS = path.join(ROOT, "docs");
const PORT = process.env.PICTURES_PORT ?? "8003";
const NAME = `pm-pictures-${PORT}`;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const FRAMES_PER_SECOND = 10;

const run = (command, ...args) => execFileSync(command, args, { cwd: ROOT });

const dayFromNow = (days) => {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return day.toLocaleDateString("sv"); // YYYY-MM-DD on this computer's clock
};

// Column, title, details, and days until it is due.
const CARDS = [
  ["col-backlog", "Renew the food safety certificate", "The form and the fee are ready. It ran out last week.", -4],
  ["col-backlog", "Write the menu for January", "Six breads and two cakes. The printer needs it."],
  ["col-discovery", "Taste the new rye recipe", "Bake three small loaves and compare them."],
  ["col-progress", "Pay the oven repair", "Invoice 104, by bank transfer.", 1],
  ["col-progress", "Photos for the website", "Bread, the shop window and the team.", 4],
  ["col-review", "Choose a new coffee supplier", "Two offers are in. It can wait."],
  ["col-done", "Order paper bags", "500 small, 200 large.", 0],
];

const inventedBoard = () => {
  const seed = JSON.parse(readFileSync(path.join(ROOT, "backend/app/seed_board.json"), "utf8"));
  const columns = seed.columns.map((column) => ({ ...column, cardIds: [] }));
  const cards = {};
  CARDS.forEach(([columnId, title, details, days], index) => {
    const id = `card-${index + 1}`;
    const due = days === undefined ? {} : { dueDate: dayFromNow(days) };
    cards[id] = { id, title, details, ...due };
    columns.find((column) => column.id === columnId).cardIds.push(id);
  });
  return { columns, cards };
};

const startApp = async () => {
  run("docker", "build", "-q", "-t", "pm-pictures", ".");
  // Demo mode, and the real addresses emptied, so nothing real can be on a picture.
  run(
    "docker", "run", "-d", "--rm", "--name", NAME, "-p", `127.0.0.1:${PORT}:8000`,
    "--env-file", ".env", "-e", "LINEAR_DEMO=1", "-e", "LINEAR_API_KEY=",
    "-e", "GOOGLE_CALENDAR_ICS_URL=", "pm-pictures"
  );
  await expect(async () => {
    expect((await fetch(`${BASE_URL}/api/health`)).ok).toBe(true);
  }).toPass({ timeout: 30_000 });
};

/** A signed-in page with the invented board open. */
const openPage = async (browser, viewport) => {
  const context = await browser.newContext({ baseURL: BASE_URL, viewport, deviceScaleFactor: 1.5 });
  const page = await context.newPage();
  await page.request.post("/api/login", { data: { username: "user", password: "password" } });
  await page.request.patch("/api/boards/1", { data: { name: "Bakery" } });
  const saved = await page.request.put("/api/boards/1", { data: inventedBoard() });
  expect(saved.ok()).toBe(true);
  await page.goto("/#/boards/1");
  await expect(page.getByTestId("task-DEMO-5")).toBeVisible();
  return page;
};

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const picture = (page, name) =>
  page.screenshot({ path: path.join(DOCS, name), animations: "disabled" });

const showWeek = async (page) => {
  await button(page, "Week").click();
  await expect(page.getByTestId("event").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
};

const takeStills = async (browser) => {
  const page = await openPage(browser, { width: 1440, height: 820 });
  await picture(page, "board.png");
  await showWeek(page);
  await picture(page, "week.png");
  await button(page, "List").click();
  await picture(page, "week-list.png");
  await page.context().close();
};

const takeChat = async (browser) => {
  const page = await openPage(browser, { width: 1440, height: 820 });
  await page.getByRole("button", { name: "Ask the AI" }).click();
  const question = "Move the oven repair to Done, and add a card to Discovery to call the coffee supplier tomorrow.";
  await page.getByLabel("Message", { exact: true }).fill(question);
  await button(page, "Send").click();
  await expect(button(page, "Undo AI change")).toBeVisible({ timeout: 60_000 });
  const discovery = page.getByTestId("column-col-discovery").locator('[data-testid^="card-"]');
  await expect(discovery).toHaveCount(2);
  await expect(discovery.last()).toContainText(/coffee supplier/i);
  await picture(page, "chat.png");
  await page.context().close();
};

/** Takes the frames of a moving picture, with a drawn pointer, as a page has none. */
const createRecorder = async (page, folder) => {
  let count = 0;
  let at = { x: 700, y: 620 };
  await page.evaluate(() => {
    const pointer = document.createElement("div");
    pointer.id = "pointer";
    pointer.innerHTML =
      '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11-7 1-4 7z" fill="#fff" stroke="#000" stroke-width="1.5"/></svg>';
    pointer.style.cssText = "position:fixed;z-index:9999;pointer-events:none;left:0;top:0";
    document.body.append(pointer);
  });
  const place = () =>
    page.evaluate(({ x, y }) => {
      document.getElementById("pointer").style.transform = `translate(${x - 4}px, ${y - 2}px)`;
    }, at);
  const frame = async () => {
    const name = `${String(count++).padStart(4, "0")}.png`;
    await page.screenshot({ path: path.join(folder, name) });
  };
  const hold = async (seconds) => {
    for (let i = 0; i < seconds * FRAMES_PER_SECOND; i += 1) await frame();
  };
  const click = async (target) => {
    const box = await target.boundingBox();
    const [from, to] = [at, { x: box.x + box.width / 2, y: box.y + box.height / 2 }];
    for (let step = 1; step <= 8; step += 1) {
      const part = (1 - Math.cos((Math.PI * step) / 8)) / 2;
      at = { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
      await place();
      await page.mouse.move(at.x, at.y);
      await frame();
    }
    await hold(0.3);
    await page.mouse.click(at.x, at.y);
  };
  await place();
  return { hold, click, seconds: () => count / FRAMES_PER_SECOND };
};

const takePlan = async (browser) => {
  const page = await openPage(browser, { width: 1440, height: 820 });
  await showWeek(page);
  const folder = mkdtempSync(path.join(tmpdir(), "pm-plan-"));
  const { hold, click, seconds } = await createRecorder(page, folder);
  const rows = page.locator('[data-testid^="proposal-"]');
  const withDay = rows.filter({ has: button(page, "Accept") });

  await hold(1.5);
  await click(button(page, "Plan my week"));
  await hold(1);
  await expect(withDay.nth(1)).toBeVisible({ timeout: 60_000 });
  await picture(page, "plan.png");
  await hold(2.5);
  const ids = await withDay.evaluateAll((items) => items.map((item) => item.dataset.testid));
  await click(button(page.getByTestId(ids[0]), "Accept"));
  await expect(page.getByTestId(ids[0])).toContainText("Accepted");
  await hold(2);
  await click(button(page.getByTestId(ids[1]), "Refuse"));
  await expect(button(page.getByTestId(ids[1]), "Refused")).toBeVisible();
  await hold(2.5);

  run(
    "ffmpeg", "-y", "-loglevel", "error", "-framerate", String(FRAMES_PER_SECOND),
    "-i", path.join(folder, "%04d.png"), "-vf",
    "scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
    path.join(DOCS, "plan.gif")
  );
  rmSync(folder, { recursive: true });
  console.log(`plan.gif: ${seconds()} seconds`);
  await page.context().close();
};

await startApp();
const browser = await chromium.launch();
try {
  await takeStills(browser);
  await takeChat(browser);
  await takePlan(browser);
} finally {
  await browser.close();
  run("docker", "stop", NAME);
}
