import { devices, expect, type Page, test } from "@playwright/test";

const part = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const bag = (page: Page) => page.getByRole("status", { name: "Bag" });
const total = (page: Page) =>
  page.getByRole("complementary").getByRole("status");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Two cacti from Sapling (₪60, delivery ₪30) and a speaker from North Audio (₪590, delivery ₪20). */
async function fillBag(page: Page) {
  await page.goto("/browse?sort=shop");
  const add = (name: string) =>
    page.getByRole("button", { name: `Add ${name} to bag` }).click();
  await add("Small cactus");
  await add("Shelf speaker");
  await bag(page).getByRole("link").click();
  await page.waitForURL("**/bag");
  await part(page, "Sapling").getByRole("button", { name: "One more" }).click();
  await expect(total(page)).toContainText("₪760");
}

async function signUpToPay(page: Page) {
  await page.getByRole("button", { name: "Check out" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create an account" }).click();
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  await dialog.getByLabel("Name", { exact: true }).fill("Sam de Vries");
  await dialog.getByLabel("Email").fill(`pay-${id}@example.com`);
  await dialog
    .getByLabel("Password", { exact: true })
    .fill("test-only-password");
  await dialog
    .getByRole("button", { name: "Create account and go on" })
    .click();
  await expect(heading(page)).toHaveText("How do you want to pay?");
  // While the window closes, it still has the keyboard.
  await expect(dialog).toBeHidden();
}

async function pay(page: Page) {
  await page.getByLabel("Street and building").fill("1 Test Street");
  await page.getByLabel("City").fill("Springfield");
  await page.getByLabel("Postcode").fill("10001");
  await page.getByRole("button", { name: "Place the order" }).click();
  await page.waitForURL("**/orders/**");
}

test("the bag sorts itself by shop and keeps what is saved for later", async ({
  page,
}) => {
  await fillBag(page);
  await expect(heading(page)).toHaveText("2 parcels on the way to one door");

  const later = part(page, "Saved for later");
  const speaker = part(page, "North Audio").getByRole("listitem");
  // Both have to be in sight, or the page scrolls away under the pressed mouse.
  await later.scrollIntoViewIfNeeded();
  await speaker.dragTo(later);
  await expect(heading(page)).toHaveText("1 parcel on the way to one door");
  await expect(total(page)).toContainText("₪150");
  await page.reload();
  await expect(total(page)).toContainText("₪150");

  await later.getByRole("button", { name: /Put back: Shelf speaker/ }).click();
  await expect(total(page)).toContainText("₪760");

  const cactus = part(page, "Sapling");
  await cactus.getByRole("button", { name: "One fewer" }).click();
  await expect(total(page)).toContainText("₪700");
  await cactus.getByRole("button", { name: "One fewer" }).click();
  await expect(cactus).toBeHidden();
  await expect(bag(page)).toHaveText("Bag, 1");
});

test("a bag is brought up to date before anyone pays", async ({ page }) => {
  await fillBag(page);
  // The page's own check has to be over, or it writes the bag again.
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("bag") ?? "");
    const [cactus, speaker] = saved.state.items;
    cactus.product.price = 11;
    speaker.product.id = "offer_that_is_gone";
    localStorage.setItem("bag", JSON.stringify(saved));
  });
  await page.reload();
  await expect(
    page.getByText("The price changed from ₪11 to ₪60."),
  ).toBeVisible();
  await expect(page.getByText("No longer for sale.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Check out" })).toBeDisabled();
  await page.getByRole("button", { name: "Take it out" }).click();
  await expect(page.getByRole("button", { name: "Check out" })).toBeEnabled();
  await expect(total(page)).toContainText("₪150");
});

test("a visitor signs in, pays once and follows the parcels", async ({
  page,
}) => {
  await fillBag(page);
  await signUpToPay(page);
  await expect(page.getByText("no money moves")).toBeVisible();

  // The browser's back button goes back to the bag, not out of it.
  await page.goBack();
  await expect(heading(page)).toHaveText("2 parcels on the way to one door");
  await page.getByRole("button", { name: "Payment and address" }).click();

  await page.getByRole("button", { name: "Place the order" }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Enter the street and building." }),
  ).toBeVisible();
  await pay(page);

  await expect(heading(page)).toHaveText("Two shops are packing your order");
  await expect(bag(page)).toHaveText("Bag, 0");
  const parcels = page
    .getByRole("main")
    .getByRole("button", { expanded: false });
  const open = page.getByRole("main").getByRole("button", { expanded: true });
  await expect(open).toHaveCount(1);
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();
  const closed = await parcels.textContent();
  await parcels.click();
  await expect(open).toHaveText(closed ?? "");
  await expect(page.getByText("₪760 for 2 parcels")).toBeVisible();

  // The account lists it and leads back to it.
  const order = page.url();
  await page.goto("/account");
  await page.getByRole("link", { name: /2 parcels from .*₪760/ }).click();
  await expect(heading(page)).toHaveText("Two shops are packing your order");
  expect(new URL(page.url()).pathname).toBe(new URL(order).pathname);

  // The next order remembers the address.
  await fillBag(page);
  await page.getByRole("button", { name: "Check out" }).click();
  await expect(page.getByLabel("Street and building")).toHaveValue(
    "1 Test Street",
  );

  // Nobody else can open this order.
  await page.context().clearCookies();
  await page.goto(order);
  await expect(page).toHaveURL(/\/sign-in$/);
});

test.describe("on a phone", () => {
  const { defaultBrowserType: _, ...phone } = devices["Pixel 7"];
  test.use({ ...phone, colorScheme: "dark" });

  test("swiping aside saves for later, and everything fits", async ({
    page,
  }) => {
    const fits = async () =>
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
    await fillBag(page);
    await fits();
    const item = part(page, "North Audio").getByRole("listitem");
    await item.scrollIntoViewIfNeeded();
    const box = await item.boundingBox();
    if (!box) throw new Error("No item");
    const y = box.y + 30;
    await page.mouse.move(box.x + 40, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 240, y, { steps: 10 });
    await page.mouse.up();
    await expect(
      page.getByRole("button", { name: /Put back: Shelf speaker/ }),
    ).toBeVisible();
    await signUpToPay(page);
    await fits();
    await pay(page);
    await expect(heading(page)).toHaveText("One shop is packing your order");
    await fits();
  });
});

test("with reduced motion the parcel simply stands at its stop", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fillBag(page);
  await signUpToPay(page);
  await pay(page);
  const box = page.locator("[data-box]").first();
  await expect(box).toBeVisible();
  const stands = await box.boundingBox();
  await page.waitForTimeout(400);
  expect(await box.boundingBox()).toEqual(stands);
});
