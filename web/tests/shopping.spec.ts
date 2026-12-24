import {
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";

const part = (page: Page, name: string) => page.getByRole("region", { name });
const bag = (page: Page) => page.getByRole("status", { name: "Bag" });
const names = (list: Locator) =>
  list.getByRole("listitem").getByRole("heading").allTextContents();
const cards = (page: Page) => page.getByRole("list", { name: "Products" });
const headphones = "/products/over-ear-headphones";

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

async function signUp(page: Page) {
  await page.goto("/join");
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  await page.getByLabel("Name", { exact: true }).fill("Sam");
  await page.getByLabel("Email", { exact: true }).fill(`fan-${id}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  await page.getByRole("button", { name: "Create customer account" }).click();
  await page.waitForURL("**/account");
}

/** What a canvas shows, to see that it changes. */
const look = (canvas: Locator) =>
  canvas.screenshot().then((picture) => picture.toString("base64"));

test.describe("browsing", () => {
  test("filters narrow the products and stay in the address", async ({
    page,
  }) => {
    await page.goto("/browse");
    const rows = (name: string) => page.getByRole("group", { name });
    await rows("Category").getByRole("button", { name: "Plants" }).click();
    await expect(page.getByText("2 products.")).toBeVisible();
    await expect(page).toHaveURL(/\?category=plants$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plants");

    await page.getByRole("slider", { name: "Highest price" }).fill("20");
    await expect(page.getByText("1 product.")).toBeVisible();
    expect(await names(cards(page))).toEqual(["Small cactus"]);
    await page.reload();
    await expect(page.getByText("1 product.")).toBeVisible();

    await rows("Shop").getByRole("button", { name: "Desk Dept" }).click();
    await expect(page.getByText("Nothing matches all of that.")).toBeVisible();
    await page.getByRole("button", { name: "Clear the filters" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "All products",
    );
  });

  test("sorting by price moves the cards", async ({ page }) => {
    await page.goto("/browse?shop=north-audio");
    const last = cards(page).getByRole("listitem").filter({ hasText: "strip" });
    const sort = page.getByRole("combobox", { name: "Sort by" });
    // The plugin loads after the page, so try until one change glides.
    await expect(async () => {
      await sort.selectOption("shop");
      await expect(last).toHaveCSS("transform", "none");
      await sort.selectOption("low");
      await expect(last).not.toHaveCSS("transform", "none", { timeout: 400 });
    }).toPass();
    await expect
      .poll(() => names(cards(page)).then((all) => all[0]))
      .toBe("Headband strip");
  });

  test("a card is dragged onto the bag", async ({ page }) => {
    await page.goto("/browse?category=plants");
    await cards(page)
      .getByRole("listitem")
      .filter({ hasText: "Small cactus" })
      .dragTo(bag(page));
    await expect(bag(page)).toHaveText("Bag, 1");
  });
});

test.describe("a shop", () => {
  test("things on the counter change places", async ({ page }) => {
    await page.goto("/shops/north-audio");
    const counter = part(page, "On the counter");
    const goods = counter.getByRole("listitem");
    const before = await goods.allTextContents();
    await goods.nth(1).scrollIntoViewIfNeeded();
    const from = await goods.nth(0).boundingBox();
    const to = await goods.nth(1).boundingBox();
    if (!from || !to) throw new Error("Nothing on the counter");
    const y = from.y + from.height - 260;
    await page.mouse.move(from.x + from.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width * 0.8, y, { steps: 12 });
    await page.mouse.up();
    await expect(goods.nth(0)).toHaveText(before[1] ?? "");
    await expect(goods.nth(1)).toHaveText(before[0] ?? "");
    expect(new URL(page.url()).pathname).toBe("/shops/north-audio");
  });

  test("a customer follows it and asks something", async ({ page }) => {
    await page.goto("/shops/north-audio");
    await page.getByRole("button", { name: "Follow shop" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    await signUp(page);
    await page.goto("/shops/north-audio");
    await page.getByRole("button", { name: "Follow shop" }).click();
    const following = page.getByRole("button", { name: "Following" });
    await expect(following).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.reload();
    await expect(following).toHaveAttribute("aria-pressed", "true");

    const ask = part(page, "Ask the shop something");
    await ask.getByRole("button", { name: "Send question" }).click();
    await expect(ask.getByText("Write your question first.")).toBeVisible();
    await ask.getByRole("button", { name: "Can I pick it up?" }).click();
    await expect(ask.getByLabel("Your question")).toHaveValue(
      "Can I pick it up?",
    );
    await ask.getByRole("button", { name: "Send question" }).click();
    await expect(ask.getByText("Question sent")).toBeVisible();
  });
});

test.describe("a product", () => {
  test("it turns by dragging and changes its finish", async ({ page }) => {
    await page.goto(headphones);
    const model = page.getByRole("img", { name: /petrol\. Drag to turn/ });
    await expect(model).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(1300); // it turns to its best side first
    const start = await look(model);
    const box = await model.boundingBox();
    if (!box) throw new Error("No model");
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(1300);
    expect(await look(model)).not.toBe(start);

    await page.getByRole("button", { name: "Yellow" }).click();
    await expect(
      page.getByRole("img", { name: /yellow\. Drag to turn/ }),
    ).toBeVisible();
  });

  test("another shop is chosen and its price goes in the bag", async ({
    page,
  }) => {
    await page.goto(`${headphones}?shop=north-audio`);
    const shops = part(page, "Shops selling this").getByRole("listitem");
    await expect(shops).toHaveCount(3);
    await expect(shops.first()).toContainText("Second Listen");
    await page.getByRole("button", { name: "Fastest" }).click();
    await expect(shops.first()).toContainText("Desk Dept");
    await shops.first().getByRole("button").click();
    await expect(page.getByText("Sold by Desk Dept")).toBeVisible();
    await page.getByRole("button", { name: "Add to bag, $250" }).click();
    await expect(bag(page)).toHaveText("Bag, 1");
  });

  test("it comes apart and its parts can be bought", async ({ page }) => {
    await page.goto(headphones);
    const parts = part(page, "Spare parts");
    await parts.scrollIntoViewIfNeeded();
    const slider = parts.getByRole("slider", { name: "Take it apart" });
    await expect(slider).toBeVisible({ timeout: 20_000 });
    await parts.getByText("Keep it for years").scrollIntoViewIfNeeded();
    await expect
      .poll(() => slider.inputValue().then(Number))
      .toBeGreaterThan(10);
    await slider.fill("100");
    await expect(slider).toHaveValue("100");
    await parts.getByRole("button", { name: "Add Driver to bag" }).click();
    await expect(bag(page)).toHaveText("Bag, 1");
  });

  test("it keeps its picture when 3D is not possible", async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto(headphones);
    await page.waitForTimeout(2500);
    await expect(page.getByAltText("Over-ear headphones")).toBeVisible();
    await expect(page.getByText("Drag to turn")).toHaveCount(0);
  });

  test("an unknown address says so", async ({ page }) => {
    const answer = await page.goto("/products/no-such-thing");
    expect(answer?.status()).toBe(404);
  });
});

test("with reduced motion nothing moves by itself", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(headphones);
  const model = page.getByRole("img", { name: /petrol\. Drag to turn/ });
  await expect(model).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(300);
  const start = await look(model);
  await page.waitForTimeout(500);
  expect(await look(model)).toBe(start);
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

  test("everything fits, also the top bar", async ({ page }) => {
    for (const width of [340, 390, 412])
      for (const path of ["/browse", "/shops/north-audio", headphones]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        const end = await bag(page).evaluate(
          (e) => e.getBoundingClientRect().right,
        );
        expect(end).toBeLessThanOrEqual(width - 12);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
      }
  });

  test("scrolling lights up the card in the middle", async ({ page }) => {
    await page.goto("/browse");
    const card = cards(page).getByRole("listitem").nth(3);
    await expect(card).not.toHaveAttribute("data-active", "true");
    await expect(async () => {
      await card.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await expect(card).toHaveAttribute("data-active", "true", {
        timeout: 500,
      });
    }).toPass();
  });

  test("scrolling turns the product", async ({ page }) => {
    await page.addInitScript(() => {
      const { prototype } = WebGL2RenderingContext;
      const draw = prototype.drawElements;
      prototype.drawElements = function (...args) {
        const { dataset } = document.body;
        dataset.drawn = String(Number(dataset.drawn ?? 0) + 1);
        draw.apply(this, args);
      };
    });
    await page.goto(headphones);
    const model = page.getByRole("img", { name: /petrol\. Drag to turn/ });
    await expect(model).toBeVisible({ timeout: 20_000 });
    const drawn = () =>
      page.evaluate(() => Number(document.body.dataset.drawn));
    // It turns to its best side first, and then stands still.
    await expect(async () => {
      const before = await drawn();
      await page.waitForTimeout(500);
      expect(await drawn()).toBe(before);
    }).toPass();
    const still = await drawn();
    await page.evaluate(() => scrollBy(0, 150));
    await expect.poll(drawn).toBeGreaterThan(still);
  });
});
