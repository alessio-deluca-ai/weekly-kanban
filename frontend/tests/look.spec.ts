import { expect, test, type Page } from "@playwright/test";
import { openSeedBoard, tasks } from "./helpers";

/** Every different look of the cards whose test id starts with this. */
const looks = (page: Page, prefix: string) =>
  page.locator(`[data-testid^="${prefix}"]`).evaluateAll((cards) => {
    const all = cards.map((card) => {
      const heading = card.querySelector("h4")!;
      const title = getComputedStyle(heading);
      const box = getComputedStyle(card);
      return JSON.stringify({
        font: title.fontFamily,
        size: title.fontSize,
        weight: title.fontWeight,
        lineHeight: title.lineHeight,
        color: title.color,
        fromTop: heading.getBoundingClientRect().top - card.getBoundingClientRect().top,
        fromSides: card.clientWidth - heading.clientWidth,
        background: box.backgroundColor,
        padding: box.padding,
        corners: box.borderRadius,
      });
    });
    return [...new Set(all)].map((look) => JSON.parse(look));
  });

test("Linear cards look like the user's own, except for the edge", async ({ page }) => {
  await openSeedBoard(page);
  const titles = [];
  for (const view of ["Board", "Week"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    await expect(page.locator(`section[aria-label="${view}"]`)).toBeVisible();
    await expect(tasks(page).first()).toBeVisible();
    const own = await looks(page, "card-");
    expect(own).toHaveLength(1);
    expect(await looks(page, "task-")).toEqual(own);
    titles.push([own[0].font, own[0].size, own[0].weight]);
  }
  // The same in both views.
  expect(titles[1]).toEqual(titles[0]);
  await expect(tasks(page).first()).toHaveCSS("border-style", "dashed");
  await expect(page.getByTestId("card-card-1")).toHaveCSS("border-style", "solid");
});
