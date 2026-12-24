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
  await page.goto("/shops/little-wheels");
  await expect(heading).toHaveText("Little Wheels");
  await expect(page.getByRole("region", { name: "Shop" })).toHaveCSS(
    "background-color",
    "rgb(194, 51, 33)",
  );
});

test("a product reaches the bag by button and by dragging", async ({
  page,
}) => {
  await page.goto("/shops/clay-grain");
  const bag = page.getByRole("status", { name: "Bag" });
  await page
    .getByRole("button", { name: "Add White everyday mug to bag" })
    .click();
  await expect(bag).toHaveText("Bag, 1");
  await page
    .getByRole("article")
    .filter({ hasText: "Wide shoulder vase" })
    .dragTo(bag);
  await expect(bag).toHaveText("Bag, 2");
});

test("nothing is wider than a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
});
