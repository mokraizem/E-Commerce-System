import { devices, expect, type Page, test } from "@playwright/test";

const part = (page: Page, name: string) => page.getByRole("region", { name });
const street = (page: Page) => part(page, "Market street");
const row = (page: Page) =>
  page.getByRole("group", { name: "Shops, scrolls sideways" });
const walked = (page: Page) => row(page).evaluate((e) => e.scrollLeft);

/** Waits until the 3D stalls have taken the place of the still pictures. */
const waitFor3D = (page: Page) =>
  expect(street(page)).toHaveAttribute("data-live", "true", {
    timeout: 20_000,
  });

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

test("the street is dragged, and a drag doesn't open a shop", async ({
  page,
}) => {
  await page.goto("/");
  await waitFor3D(page);
  const stall = street(page).getByRole("link").first();
  await stall.hover();
  await expect(stall).toHaveAttribute("data-active", "true");

  const box = await stall.boundingBox();
  if (!box) throw new Error("No stall");
  // The dragging code loads after the page, so try until the street moves.
  await expect(async () => {
    await page.mouse.move(box.x + 200, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x - 100, box.y + 200, { steps: 8 });
    await page.mouse.up();
    expect(await walked(page)).toBeGreaterThan(150);
  }).toPass();
  expect(new URL(page.url()).pathname).toBe("/");

  await street(page)
    .getByRole("link", { name: /^Paper Street/ })
    .click();
  await page.waitForURL("**/shops/paper-street");
});

test("the arrows walk along the street", async ({ page }) => {
  await page.goto("/");
  await street(page)
    .getByRole("button", { name: "Further along the street" })
    .click();
  await expect.poll(() => walked(page)).toBeGreaterThan(300);
});

test("the search finds products in every shop", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox");
  await expect(async () => {
    await page.keyboard.press("/");
    await expect(search).toBeFocused({ timeout: 500 });
  }).toPass();
  await search.fill("lamp");
  const lamp = street(page).getByRole("link", { name: /^Desk lamp/ });
  await expect(lamp).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/products/desk-lamp?*");

  await page.goto("/");
  await search.fill("submarine");
  await expect(page.getByText("No shop sells that yet.")).toBeVisible();
});

test("the shelf shows one category and glides", async ({ page }) => {
  await page.goto("/");
  const shelf = part(page, "Products at true size");
  const cactus = shelf.getByRole("listitem").filter({ hasText: "cactus" });
  // The plugin loads after the page, so try until one change glides.
  await expect(async () => {
    await shelf.getByRole("button", { name: "Everything" }).click();
    await expect(cactus).toHaveCSS("transform", "none");
    await shelf.getByRole("button", { name: "Plants" }).click();
    await expect(cactus).not.toHaveCSS("transform", "none", { timeout: 200 });
  }).toPass();
  await expect(cactus).toHaveCSS("transform", "none");
  await expect(shelf.getByRole("listitem")).toHaveCount(2);
  await cactus.hover();
  await expect(cactus.getByText("10.6 × 21.4 cm")).toHaveCSS("opacity", "1");
});

test("the products come in another order with every visit", async ({
  page,
}) => {
  const orders = new Set<string>();
  for (let visit = 0; visit < 4; visit++) {
    await page.goto("/");
    const goods = part(page, "All products").getByRole("listitem");
    await expect(goods).toHaveCount(8);
    orders.add((await goods.getByRole("heading").allTextContents()).join());
  }
  expect(orders.size).toBeGreaterThan(1);
});

test("the filters on the home page work and stay in its address", async ({
  page,
}) => {
  await page.goto("/");
  const goods = part(page, "All products");
  const cards = goods.getByRole("listitem");
  const names = () => cards.getByRole("heading").allTextContents();
  const first = await names();
  await goods.getByRole("button", { name: "Show more" }).click();
  await expect.poll(() => cards.count()).toBeGreaterThan(8);
  // More products follow the ones that were there, and none comes twice.
  const all = await names();
  expect(all.slice(0, 8)).toEqual(first);
  expect(new Set(all).size).toBe(all.length);

  await goods
    .getByRole("group", { name: "Category" })
    .getByRole("button", { name: "Plants" })
    .click();
  await expect(cards).toHaveCount(2);
  await expect(goods.getByRole("heading", { level: 2 }).first()).toHaveText(
    "Plants",
  );
  await expect(page).toHaveURL(/\/\?category=plants$/);
  await goods
    .getByRole("combobox", { name: "Sort by" })
    .selectOption("Lowest price");
  await expect.poll(names).toEqual(["Small cactus", "Snake plant"]);
  await page.reload();
  await expect.poll(names).toEqual(["Small cactus", "Snake plant"]);
});

test("the bag sorts products into a parcel from each shop", async ({
  page,
}) => {
  await page.goto("/");
  const bag = part(page, "One bag, several parcels");
  const parcels = bag.getByRole("region");
  // The products are random, so look which shop has two among them.
  const labels = await bag
    .getByRole("listitem")
    .getByRole("button")
    .evaluateAll((all) => all.map((e) => e.getAttribute("aria-label") ?? ""));
  const shopOf = (label: string) => label.split(", ").at(-1) ?? "";
  const twice = labels.map(shopOf).find((s, i, all) => all.indexOf(s) < i);
  const pair = labels.filter((l) => shopOf(l) === twice);
  const other = labels.find((l) => shopOf(l) !== twice);
  if (!pair[1] || !other) throw new Error("Too few products");
  const product = (name: string) =>
    bag.getByRole("button", { name, exact: true });

  await product(pair[0] ?? "").click();
  await product(pair[1]).click();
  await expect(parcels).toHaveCount(1);
  await product(other).dragTo(bag.getByText("Fill one bag"));
  await expect(parcels).toHaveCount(2);
  await expect(bag.getByText(/^Bag total, \$\d+$/)).toBeAttached();

  await bag
    .getByRole("region", { name: `Parcel from ${shopOf(other)}` })
    .getByRole("img")
    .dblclick();
  await expect(parcels).toHaveCount(1);
  await bag.getByRole("button", { name: "Empty the bag" }).click();
  await expect(bag.getByText("Nothing packed yet.")).toBeVisible();
});

test("a name appears on the visitor's own stall", async ({ page }) => {
  await page.goto("/");
  const own = part(page, "Open a shop");
  await own.getByLabel("Name of your shop").fill("Mo's Corner");
  await expect(own.getByText("Mo's Corner")).toBeAttached();
  await own.getByRole("button", { name: "Green" }).click();
  await expect(own.getByRole("button", { name: "Green" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await own.getByRole("link", { name: "Open a shop" }).click();
  await page.waitForURL("**/join?as=vendor");
});

test("the page works with still pictures when 3D is not possible", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await expect(street(page).getByText("Desk Dept")).toBeVisible();
  await page.waitForTimeout(3000);
  await expect(street(page)).toHaveAttribute("data-live", "false");
  await street(page)
    .getByRole("link", { name: /^Desk Dept/ })
    .click();
  await page.waitForURL("**/shops/desk-dept");
});

test.describe("on a phone", () => {
  const { viewport, userAgent, deviceScaleFactor } = devices["Pixel 7"];
  test.use({
    viewport,
    userAgent,
    deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
  });

  test("a swipe walks the street and lifts the next stall", async ({
    page,
  }) => {
    await page.goto("/");
    await waitFor3D(page);
    const stalls = street(page).getByRole("link");
    await expect(stalls.first()).toHaveAttribute("data-active", "true");

    const finger = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      finger.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: 500 }],
      });
    await touch("touchStart", 320);
    for (let x = 300; x > 60; x -= 20) await touch("touchMove", x);
    await touch("touchEnd");
    await expect.poll(() => walked(page)).toBeGreaterThan(200);
    await expect(stalls.first()).toHaveAttribute("data-active", "false");
  });

  test("scrolling down moves the stalls and puts the goods on the shelf", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const { prototype } = WebGL2RenderingContext;
      const draw = prototype.drawElements;
      prototype.drawElements = function (...args) {
        const { dataset } = document.body;
        dataset.drawn = String(Number(dataset.drawn ?? 0) + 1);
        draw.apply(this, args);
      };
    });
    await page.goto("/");
    await waitFor3D(page);
    // Nothing is drawn while nothing moves, and the page moving is enough to draw again.
    const drawn = () =>
      page.evaluate(() => Number(document.body.dataset.drawn));
    await expect(async () => {
      const before = await drawn();
      await page.waitForTimeout(500);
      expect(await drawn()).toBe(before);
    }).toPass();
    const still = await drawn();
    await page.evaluate(() => scrollTo(0, 200));
    await expect.poll(drawn).toBeGreaterThan(still);

    const goods = part(page, "Products at true size").locator("[data-put]");
    await goods.first().scrollIntoViewIfNeeded();
    await expect(goods.first()).toHaveCSS("transform", "none");
  });
});

test("with reduced motion nothing moves by itself", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await waitFor3D(page);
  await page.mouse.wheel(0, 200);
  const shelf = part(page, "Products at true size");
  await shelf.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await expect(shelf.locator("[data-put]").first()).toHaveCSS(
    "transform",
    "none",
  );
});
