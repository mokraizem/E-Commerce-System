import { expect, test } from "@playwright/test";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test("the approved font and shop colours are used", async ({ page }) => {
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveCSS("font-family", /schibsted/i);
  await page.getByRole("button", { name: "Little Wheels" }).click();
  await expect(heading).toHaveText("Little Wheels");
  await expect(page.getByRole("region", { name: "Shop colours" })).toHaveCSS(
    "background-color",
    "rgb(194, 51, 33)",
  );
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("a product reaches the bag by button and by dragging", async ({
  page,
}) => {
  const bag = page.getByRole("status", { name: "Bag" });
  await page.getByRole("button", { name: "Add Glazed mug to bag" }).click();
  await expect(bag).toHaveText("Bag, 1");
  await page.getByRole("article").filter({ hasText: "Desk lamp" }).dragTo(bag);
  await expect(bag).toHaveText("Bag, 2");
  await page.getByRole("button", { name: "Empty the bag" }).click();
  await expect(bag).toHaveText("Bag, 0");
});

test("nothing is wider than a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
});
