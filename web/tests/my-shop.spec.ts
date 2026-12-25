import { devices, expect, type Page, test } from "@playwright/test";
import { enter, type OwnShop, openShop, sell } from "./own-shop";

// What a vendor changes on their own stall, and what customers see of it.
let shop: OwnShop;
let name: string;
let errors: string[];

test.beforeEach(async ({ page, request, baseURL }) => {
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;
  name = `Shop ${id}`;
  shop = await openShop(request, `mine-${id}@example.com`, name);
  await sell(request, shop, [`Mug ${id}`, `Bowl ${id}`]);
  await enter(page, shop, baseURL);
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

const main = (page: Page) => page.getByRole("main");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const said = (page: Page) => main(page).getByRole("status");
const colour = (page: Page, label: string) =>
  page
    .getByRole("group", { name: "Awning colour" })
    .getByRole("button", { name: label });

test("a vendor changes the sign and the awning", async ({ page, request }) => {
  const taken = `Taken ${name.slice(5)}`;
  await openShop(request, `taken-${name.slice(5)}@example.com`, taken);
  await page.goto("/vendor/orders");
  await page.getByRole("link", { name }).click();
  await expect(heading(page)).toHaveText("Your shop is open");

  const sign = page.getByRole("textbox", { name: "Name on the sign" });
  const change = page.getByRole("button", { name: "Change the sign" });
  await expect(change).toBeDisabled();
  await sign.fill(taken);
  await change.click();
  await expect(main(page).getByRole("alert")).toContainText(
    "Another shop has that name",
  );
  const renamed = `New ${name.slice(5)}`;
  await sign.fill(renamed);
  await sign.press("Enter");
  await expect(said(page)).toHaveText("Your new sign is up.");
  await expect(change).toBeDisabled();

  // Pressing a colour, and dragging one onto the stall.
  const colours = page
    .getByRole("group", { name: "Awning colour" })
    .getByRole("button");
  const other = colours.and(page.locator("[aria-pressed=false]")).first();
  const label = (await other.getAttribute("aria-label")) ?? "";
  await other.click();
  await expect(said(page)).toHaveText("Your new awning is up.");
  await expect(colour(page, label)).toHaveAttribute("aria-pressed", "true");
  const last = colours.last();
  const from = await last.boundingBox();
  const stall = await main(page).locator("canvas").boundingBox();
  if (!from || !stall) throw new Error("Nothing to drag");
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y, { steps: 4 });
  await page.mouse.move(stall.x + stall.width / 2, stall.y + 200, { steps: 4 });
  await page.mouse.up();
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await expect(said(page)).toHaveText("Your new awning is up.");

  await page.reload();
  await expect(sign).toHaveValue(renamed);
  await expect(last).toHaveAttribute("aria-pressed", "true");
  // The address stays, so links to the shop still work.
  await page.goto(`/shops/${shop.handle}`);
  await expect(heading(page)).toHaveText(renamed);
});

test("customers can look at a closed shop, but not buy", async ({
  page,
  browser,
  baseURL,
}) => {
  const visitor = await (await browser.newContext({ baseURL })).newPage();
  await visitor.goto(`/shops/${shop.handle}`);
  await visitor.getByRole("button", { name: /^Add Mug/ }).click();

  await page.goto("/vendor/shop");
  await page.getByRole("button", { name: "Close for a while" }).click();
  await expect(heading(page)).toHaveText("Your shop is closed");
  await expect(said(page)).toHaveText("Your shutter is down.");
  await page.goto("/vendor");
  await expect(main(page)).toContainText("is closed for now");

  // On its own page, on a product, in Browse and in the bag.
  const closed = visitor.getByRole("button", { name: "Closed for now" });
  await visitor.reload();
  await expect(main(visitor)).toContainText("Closed for now. You can look");
  await expect(closed).toHaveCount(2);
  await expect(closed.first()).toBeDisabled();
  await visitor.getByRole("link", { name: /^Bowl/ }).click();
  await expect(heading(visitor)).toContainText("Bowl");
  await expect(closed.first()).toBeDisabled();
  await visitor.goto(`/browse?shop=${shop.handle}`);
  await expect(closed).toHaveCount(2);
  await visitor.goto("/bag");
  await expect(main(visitor)).toContainText(`${name} is closed for now.`);
  await expect(
    visitor.getByRole("button", { name: "Check out" }),
  ).toBeDisabled();

  await page.goto("/vendor/shop");
  await page.getByRole("button", { name: "Open the shop" }).click();
  await expect(said(page)).toHaveText("People can buy from you again.");
  await visitor.reload();
  await expect(
    visitor.getByRole("button", { name: "Check out" }),
  ).toBeEnabled();
  await visitor.context().close();
});

test("a change that can't be saved goes back", async ({ page }) => {
  await page.goto("/vendor/shop");
  await expect(heading(page)).toHaveText("Your shop is open");
  await page.route("**/vendor/shop", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await page.getByRole("button", { name: "Close for a while" }).click();
  await expect(main(page).getByRole("alert")).toContainText("can't reach");
  await expect(heading(page)).toHaveText("Your shop is open");
});

test("only the vendor gets in", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/vendor/shop");
  await expect(page).toHaveURL(/\/join\?as=vendor/);
});

test.describe("on a phone", () => {
  const { userAgent, isMobile, hasTouch } = devices["Pixel 7"];
  const viewport = { width: 360, height: 740 };
  test.use({ viewport, userAgent, isMobile, hasTouch });

  test("the page fits, and a tap closes the shop", async ({ page }) => {
    await page.goto("/vendor/shop");
    await page.getByRole("button", { name: "Close for a while" }).tap();
    await expect(heading(page)).toHaveText("Your shop is closed");
    await expect(said(page)).toHaveText("Your shutter is down.");
    const over = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
  });
});

test.describe("with reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("the shop closes and opens without rolling", async ({ page }) => {
    await page.goto("/vendor/shop");
    await page.getByRole("button", { name: "Close for a while" }).click();
    await expect(said(page)).toHaveText("Your shutter is down.");
    await page.getByRole("button", { name: "Open the shop" }).click();
    await expect(said(page)).toHaveText("People can buy from you again.");
  });
});
