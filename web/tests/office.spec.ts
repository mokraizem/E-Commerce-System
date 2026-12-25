import { type Browser, expect, type Page, test } from "@playwright/test";

const password = "test-only-password";
const admin = "office@example.com";

// These change the market for everyone, so they put back what they change.
test.describe.configure({ mode: "default" });

async function openOffice(page: Page) {
  await page.goto("/office");
  await page.getByLabel("Email", { exact: true }).fill(admin);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Shops", exact: true }),
  ).toBeVisible();
}

const row = (page: Page, list: string, name: string) =>
  page
    .getByRole("list", { name: list, exact: true })
    .getByRole("listitem", { name, exact: true });

const visitor = async (browser: Browser) =>
  (await browser.newContext()).newPage();

test("pulling the shutter down pauses a shop, and it opens again", async ({
  page,
  browser,
}) => {
  await openOffice(page);
  await page.getByLabel("Find a shop").fill("Paper");
  const shop = row(page, "Shops", "Paper Street");
  await expect(
    page.getByRole("list", { name: "Shops" }).locator("li"),
  ).toHaveCount(1);
  await shop
    .getByRole("button", { name: /^Paper Street/ })
    .first()
    .click();

  const shutter = shop.getByTitle("Pull down to pause");
  await shutter.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600); // the row unfolds
  const box = await shutter.boundingBox();
  if (!box) throw new Error("No shutter");
  const x = box.x + box.width / 2;
  const y = box.y + box.height - 8;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 130, { steps: 8 });
  await page.mouse.up();

  await shop.getByRole("button", { name: "Pause the shop" }).click();
  await expect(shop.getByText("Give a reason")).toBeVisible();
  await shop.getByRole("button", { name: "Orders are sent too late" }).click();
  await shop.getByRole("button", { name: "Pause the shop" }).click();
  await expect(shop.getByText("Nobody can see this shop")).toBeVisible();

  const guest = await visitor(browser);
  await guest.goto("/shops/paper-street");
  await expect(
    guest.getByRole("heading", { name: "Paper Street", level: 1 }),
  ).toBeHidden();

  await shop.getByRole("button", { name: /is paused/ }).click();
  await expect(shop.getByRole("button", { name: /is open/ })).toBeVisible();
  await guest.goto("/shops/paper-street");
  await expect(
    guest.getByRole("heading", { name: "Paper Street", level: 1 }),
  ).toBeVisible();
});

test("a shop's details and products can be changed", async ({ page }) => {
  await openOffice(page);
  await page.getByLabel("Find a shop").fill("Sapling");
  const shop = row(page, "Shops", "Sapling");
  await shop
    .getByRole("button", { name: /^Sapling/ })
    .first()
    .click();
  const about = shop.getByLabel("What it says about itself");
  const before = await about.inputValue();
  await about.fill("Plants, checked by an admin.");
  await shop.getByRole("button", { name: "Save the shop" }).click();
  await expect(shop.getByText("Saved.")).toBeVisible();
  await about.fill(before);
  await shop.getByRole("button", { name: "Save the shop" }).click();
  await expect(shop.getByText("Saved.")).toBeVisible();

  await shop.getByRole("button", { name: "See its products" }).click();
  await expect(
    page.getByRole("heading", { name: "Products of Sapling" }),
  ).toBeVisible();
  const plant = row(page, "Products", "Snake plant");
  await plant
    .getByRole("button", { name: /^Snake plant/ })
    .first()
    .click();
  const price = plant.getByRole("textbox", { name: /^Price at/ });
  const old = await price.inputValue();
  await price.fill("free");
  await plant.getByRole("button", { name: "Save", exact: true }).click();
  await expect(plant.getByText("Write a price like")).toBeVisible();
  await price.fill("41,50");
  await plant.getByRole("button", { name: "Save", exact: true }).click();
  await expect(plant.getByText("₪41.50")).toBeVisible();
  await price.fill(old);
  await plant.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    plant.getByText(`₪${Number(old)}`, { exact: true }),
  ).toBeVisible();
});

test("dragging a product to the tray hides it, and back on sale", async ({
  page,
}) => {
  await openOffice(page);
  await page.getByLabel("Find a product").fill("Desk lamp");
  const lamp = row(page, "Products", "Desk lamp");
  const picture = lamp.getByTitle("Drag to the tray below");

  const dragToTray = async (text: RegExp) => {
    await picture.scrollIntoViewIfNeeded();
    await picture.hover();
    await page.mouse.down();
    await page.mouse.move(400, 400, { steps: 4 });
    const tray = page.getByText(text);
    await expect(tray).toBeInViewport({ ratio: 1 });
    await tray.hover();
    await page.mouse.up();
  };
  await dragToTray(/^Drop here to take/);
  await lamp.getByLabel("The shop gets this by email").fill("Wrong photo.");
  await lamp.getByRole("button", { name: "Hide the product" }).click();
  await expect(lamp.getByText("Hidden by you")).toBeVisible();

  await dragToTray(/^Drop here to sell/);
  await expect(lamp.getByText("On sale")).toBeVisible();
});

test("a blocked customer can't sign in and reads why", async ({
  page,
  browser,
}) => {
  const email = `blocked-${Date.now().toString(36)}@example.com`;
  const guest = await visitor(browser);
  await guest.goto("/join");
  await guest.getByLabel("Name", { exact: true }).fill("Sam");
  await guest.getByLabel("Email", { exact: true }).fill(email);
  await guest.getByLabel("Password", { exact: true }).fill(password);
  await guest.getByRole("button", { name: "Create customer account" }).click();
  await guest.waitForURL("**/account");

  await openOffice(page);
  await page.getByLabel("Find a customer").fill(email);
  const customer = row(page, "Customers", email);
  await customer.getByRole("button", { name: /can shop/ }).click();
  await customer
    .getByLabel("They read this when they sign in")
    .fill("Three parcels came back empty.");
  await customer
    .getByRole("button", { name: "Block them", exact: true })
    .click();
  await expect(customer.getByText("Blocked", { exact: true })).toBeVisible();

  // Being signed in already doesn't help.
  await guest.goto("/account");
  await expect(guest.getByRole("heading", { name: "Hello, Sam" })).toBeHidden();
  const signIn = async () => {
    await guest.goto("/sign-in");
    await guest.getByLabel("Email", { exact: true }).fill(email);
    await guest.getByLabel("Password", { exact: true }).fill(password);
    await guest.getByRole("button", { name: "Sign in to buy" }).click();
  };
  await signIn();
  await expect(guest.getByText("Three parcels came back empty.")).toBeVisible();

  await customer.getByRole("button", { name: /is blocked/ }).click();
  await expect(customer.getByText("Can shop")).toBeVisible();
  await signIn();
  await guest.waitForURL("**/account");

  const log = page.getByRole("list", { name: "Log" });
  await log.getByRole("button", { name: email }).first().click();
  await expect(log.getByRole("listitem")).toHaveCount(2);
  await expect(log).toContainText(
    `${admin} blocked ${email}: Three parcels came back empty.`,
  );
});

test("commission and categories", async ({ page }) => {
  await openOffice(page);
  const commission = page.locator("#commission");
  const usual = commission.getByRole("slider", {
    name: "The usual commission",
  });
  const old = await usual.inputValue();
  await usual.fill("12");
  await expect(commission).toContainText("the market keeps ₪24 ");
  await expect(commission).toContainText("pays the usual 12%");
  await usual.fill(old);
  await expect(commission).toContainText(`pays the usual ${old}%`);

  const name = `Garden ${Date.now().toString(36)}`;
  await commission.getByLabel("Add a category").fill(name);
  await commission.getByRole("button", { name: "Add", exact: true }).click();
  const added = row(page, "Categories", name);
  await expect(added).toBeVisible();

  await added.getByRole("slider").fill("20");
  await expect(
    added.getByRole("button", { name: /^Use the usual/ }),
  ).toBeVisible();
  await added.getByRole("button", { name: /^Use the usual/ }).click();
  await expect(added.getByText("Usual rate")).toBeVisible();

  const rows = page.getByRole("list", { name: "Categories" }).locator("li");
  const count = await rows.count();
  await added.getByRole("button", { name: `Move ${name} up` }).click();
  await expect(rows.nth(count - 2)).toHaveAttribute("aria-label", name);

  // Dragged over the row above it.
  const handle = added.getByRole("button", { name: `Rename ${name}` });
  await handle.dragTo(rows.nth(count - 3), { steps: 6 });
  await expect(rows.nth(count - 3)).toHaveAttribute("aria-label", name);
  // The button and the drag are each saved, and written down.
  await expect(
    page
      .getByRole("list", { name: "Log" })
      .getByRole("listitem")
      .filter({ hasText: name })
      .filter({ hasText: "place in the list" }),
  ).toHaveCount(2);
  await page.reload();
  await expect(rows.nth(count - 3)).toHaveAttribute("aria-label", name);

  await added.getByRole("button", { name: `Rename ${name}` }).click();
  await added.getByLabel("New name").fill(`${name}s`);
  await added.getByRole("button", { name: "Save" }).click();
  const renamed = row(page, "Categories", `${name}s`);
  await renamed.getByRole("button", { name: /Hide it$/ }).click();
  await expect(renamed.getByText("Hidden", { exact: true })).toBeVisible();
});

test("the office fits a phone", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  await openOffice(page);
  for (const list of ["Shops", "Products"])
    await page
      .getByRole("list", { name: list, exact: true })
      .locator("[aria-expanded]")
      .first()
      .click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test("a customer sees only the sign-in form of the office", async ({
  page,
}) => {
  await page.goto("/join");
  await page.getByLabel("Name", { exact: true }).fill("Sam");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`curious-${Date.now().toString(36)}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create customer account" }).click();
  await page.waitForURL("**/account");
  await page.goto("/office");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Shops", exact: true }),
  ).toBeHidden();
});

test("an admin has no bag and can't buy", async ({ page }) => {
  await openOffice(page);
  for (const path of [
    "/",
    "/browse",
    "/shops/clay-grain",
    "/products/desk-lamp",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("link", { name: "Office" })).toBeVisible();
    await expect(page.getByRole("status", { name: "Bag" })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /to bag|^Buy it now|^Add for/ }),
    ).toHaveCount(0);
  }
  await expect(page.getByText("Admins look after the market")).toBeVisible();
  for (const path of ["/bag", "/bag/pay"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/office$/);
  }
});
