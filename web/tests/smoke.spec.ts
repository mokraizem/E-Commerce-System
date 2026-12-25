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
  await expect(
    page.getByRole("region", { name: "Shop", exact: true }),
  ).toHaveCSS("background-color", "rgb(194, 51, 33)");
});

test("a product reaches the bag by its button", async ({ page }) => {
  await page.goto("/shops/clay-grain");
  const bag = page.getByRole("status", { name: "Bag" });
  await page
    .getByRole("button", { name: "Add White everyday mug to bag" })
    .click();
  await expect(bag).toHaveText("Bag, 1");
});

test("nothing is wider than a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
});

test("an address without a page is a stall with a real shop behind its shutter", async ({
  page,
}) => {
  const answer = await page.goto("/lamps/petrol-lampz");
  expect(answer?.status()).toBe(404);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Nobody has a stall here");
  await expect(page.getByText("petrol-lampz")).toBeVisible();

  const box = await page.getByTitle("Push up to see").boundingBox();
  if (!box) throw new Error("No shutter");
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height - 12);
  await page.mouse.down();
  await page.mouse.move(x, box.y + 20, { steps: 8 });
  await page.mouse.up();
  await expect(heading).toHaveText(/ is open, though$/);
  const shop = (await heading.innerText()).replace(" is open, though", "");
  await page.getByRole("link", { name: `Visit ${shop}` }).click();
  await expect(heading).toHaveText(shop);
});
