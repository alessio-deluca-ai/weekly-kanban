import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { boxes, card, column, openSeedBoard, stored } from "./helpers";

type Point = { x: number; y: number };

const middle = async (item: Locator, part = 0.5): Promise<Point> => {
  const box = (await item.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height * part };
};

/**
 * Drag with the last movements and the release right after each other, as when a hand
 * moves fast: the page gets no time to draw in between.
 */
const fling = (page: Page, input: "mouse" | "touch", start: Point, slow: Point | null, fast: Point[]) =>
  page.evaluate(
    async ({ input, start, slow, fast }) => {
      const target = document.elementFromPoint(start.x, start.y)!;
      const send = (step: "down" | "move" | "up", { x, y }: Point) => {
        const fields = { bubbles: true, cancelable: true, clientX: x, clientY: y };
        if (input === "mouse") {
          target.dispatchEvent(new MouseEvent(`mouse${step}`, fields));
          return;
        }
        // WebKit has no constructor for a single touch, so only the event is a real one.
        const name = { down: "touchstart", move: "touchmove", up: "touchend" }[step];
        const event = new TouchEvent(name, { bubbles: true, cancelable: true });
        const point = [{ clientX: x, clientY: y }];
        Object.defineProperty(event, "touches", { value: step === "up" ? [] : point });
        Object.defineProperty(event, "changedTouches", { value: point });
        target.dispatchEvent(event);
      };
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
      send("down", start);
      await wait(input === "touch" ? 300 : 0);
      if (slow) {
        send("move", { x: start.x + 8, y: start.y });
        await wait(100);
        send("move", slow);
        await wait(100);
      }
      fast.forEach((point) => send("move", point));
      send("up", fast.at(-1)!);
    },
    { input, start, slow, fast }
  );

const order = async (page: Page, id: string) =>
  (await stored(page)).columns.find((item) => item.id === id)!.cardIds;

for (const input of ["mouse", "touch"] as const) {
  test(`${input}: a card let go in a fast movement lands under the pointer`, async ({ browser }) => {
    const page = await browser.newPage({ hasTouch: input === "touch" });
    await openSeedBoard(page);
    await boxes(card(page, "card-1"), card(page, "card-5"));
    // Slowly to below the cards of the column, then fast up onto the second one.
    const end = await middle(card(page, "card-5"), 0.25);
    const below = { x: end.x, y: end.y + 300 };
    const path = [200, 100, 0].map((away) => ({ x: end.x, y: end.y + away }));
    await fling(page, input, await middle(card(page, "card-1")), below, path);
    await expect
      .poll(() => order(page, "col-progress"))
      .toEqual(["card-4", "card-1", "card-5"]);
    await page.close();
  });
}

test("a card let go fast in its own column lands under the pointer", async ({ page }) => {
  await openSeedBoard(page);
  await boxes(card(page, "card-4"), card(page, "card-5"));
  const start = await middle(card(page, "card-4"));
  const end = await middle(card(page, "card-5"));
  await fling(page, "mouse", start, { x: start.x, y: start.y + 10 }, [end]);
  await expect.poll(() => order(page, "col-progress")).toEqual(["card-5", "card-4"]);
});

test("a card let go fast in another column is not left in the one it passed", async ({ page }) => {
  await openSeedBoard(page);
  const { end: over } = await boxes(card(page, "card-1"), column(page, "col-discovery"));
  const end = await middle(card(page, "card-6"), 0.25);
  const passed = { x: over.x + over.width / 2, y: over.y + 300 };
  await fling(page, "mouse", await middle(card(page, "card-1")), passed, [end]);
  await expect.poll(() => order(page, "col-review")).toEqual(["card-1", "card-6"]);
});

test("one single movement is enough", async ({ page }) => {
  await openSeedBoard(page);
  await boxes(card(page, "card-1"), card(page, "card-5"));
  const start = await middle(card(page, "card-1"));
  const end = await middle(card(page, "card-5"), 0.25);
  await fling(page, "mouse", start, null, [end]);
  await expect.poll(() => order(page, "col-progress")).toEqual(["card-4", "card-1", "card-5"]);
});

for (const layout of ["Columns", "List"]) {
  test(`${layout}: a card let go fast lands on the day under the pointer`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.setFixedTime(new Date("2026-12-28T10:00:00"));
    await openSeedBoard(page);
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await page.getByRole("button", { name: layout, exact: true }).click();
    const day = (id: string) => page.getByTestId(`week-${id}`);
    await boxes(card(page, "card-1"), day("2026-12-31"));
    const [passed, end] = [await middle(day("2026-12-29")), await middle(day("2026-12-31"))];
    await fling(page, "mouse", await middle(card(page, "card-1")), passed, [end]);
    await expect
      .poll(async () => (await stored(page)).cards["card-1"].dueDate)
      .toBe("2026-12-31");
  });
}

test.describe("on a phone", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor } = devices["iPhone 15"];
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor });

  test("a card let go fast lands under the finger", async ({ page }) => {
    await openSeedBoard(page);
    await boxes(card(page, "card-4"), card(page, "card-5"));
    const start = await middle(card(page, "card-4"));
    const end = await middle(card(page, "card-5"));
    await fling(page, "touch", start, { x: start.x, y: start.y + 10 }, [end]);
    await expect.poll(() => order(page, "col-progress")).toEqual(["card-5", "card-4"]);
  });
});
