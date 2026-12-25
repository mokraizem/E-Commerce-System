import {
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";

// Buying from a product's own page, a bag for each person, and the 3D view.
const lamp = "/products/desk-lamp";
const bag = (page: Page) => page.getByRole("status", { name: "Bag" });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const count = (page: Page) => page.getByLabel(/^How many/);
const more = (page: Page) => page.getByRole("button", { name: /^One more/ });
const fewer = (page: Page) => page.getByRole("button", { name: /^One fewer/ });
const password = "test-only-password";

let errors: string[];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

const newEmail = () =>
  `own-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}@example.com`;

async function signUp(page: Page, email: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create an account" }).click();
  await dialog.getByLabel("Name", { exact: true }).fill("Sam de Vries");
  await dialog.getByLabel("Email").fill(email);
  await dialog.getByLabel("Password", { exact: true }).fill(password);
  await dialog
    .getByRole("button", { name: "Create account and go on" })
    .click();
  await expect(dialog).toBeHidden();
}

test("the number on the product page is the one in the bag", async ({
  page,
}) => {
  await page.goto(lamp);
  await expect(fewer(page)).toBeDisabled();
  await more(page).click();
  await expect(count(page)).toHaveValue("2");
  await expect(bag(page)).toHaveText("Bag, 0");
  await page.getByRole("button", { name: /^Add to bag/ }).click();
  await expect(bag(page)).toHaveText("Bag, 2");
  await more(page).click();
  await expect(bag(page)).toHaveText("Bag, 3");
  await count(page).fill("1");
  await expect(bag(page)).toHaveText("Bag, 1");
  await page.reload();
  await expect(count(page)).toHaveValue("1");
  await expect(
    page.getByRole("button", { name: "Go to your bag, 1" }),
  ).toBeVisible();
  await fewer(page).click();
  await expect(bag(page)).toHaveText("Bag, 0");
  await expect(page.getByRole("button", { name: /^Add to bag/ })).toBeVisible();
});

test("one product is bought right away, and the bag stays", async ({
  page,
}) => {
  await page.goto("/shops/sapling");
  await page.getByRole("button", { name: "Add Small cactus to bag" }).click();
  await page.goto(lamp);
  await more(page).click();
  await page.getByRole("button", { name: "Buy it now" }).click();
  await signUp(page, newEmail());
  await expect(heading(page)).toHaveText("How do you want to pay?");
  await expect(page.getByText(/^Only 2 × /)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^Only 2 × /)).toBeVisible();
  await page.getByLabel("Street and building").fill("1 Test Street");
  await page.getByLabel("City").fill("Springfield");
  await page.getByLabel("Postcode").fill("10001");
  await page.getByRole("button", { name: "Place the order" }).click();
  await page.waitForURL("**/orders/**");
  await expect(page.getByRole("main")).toContainText(/lamp/i);
  await expect(page.getByRole("main")).not.toContainText("cactus");
  await expect(bag(page)).toHaveText("Bag, 1");
});

test("everyone has their own bag", async ({ page }) => {
  // What a visitor chose goes along when they sign in.
  await page.goto("/shops/sapling");
  await page.getByRole("button", { name: "Add Small cactus to bag" }).click();
  await page.goto("/bag");
  await page.getByRole("button", { name: "Check out" }).click();
  const first = newEmail();
  await signUp(page, first);
  await expect(heading(page)).toHaveText("How do you want to pay?");

  const leave = async () => {
    await page.context().clearCookies();
    await page.goto("/shops/north-audio");
  };
  await leave();
  await expect(bag(page)).toHaveText("Bag, 0");
  await page.getByRole("button", { name: "Add Shelf speaker to bag" }).click();
  await page.goto("/bag");
  await page.getByRole("button", { name: "Check out" }).click();
  await signUp(page, newEmail());
  await page.goto("/bag");
  const inside = page.getByRole("region", { name: "In your bag" });
  await expect(inside).toContainText("Shelf speaker");
  await expect(inside).not.toContainText("cactus");

  await leave();
  await expect(bag(page)).toHaveText("Bag, 0");
  await page.goto("/sign-in");
  await page.getByLabel("Email").first().fill(first);
  await page.getByLabel("Password", { exact: true }).first().fill(password);
  await page.keyboard.press("Enter");
  await page.waitForURL("**/account");
  await page.goto("/bag");
  await expect(inside).toContainText("Small cactus");
  await expect(inside).not.toContainText("speaker");
});

/** What the canvas shows now, to compare. */
const look = async (model: Locator) =>
  (await model.screenshot()).toString("base64");

test("the 3D view turns, moves and comes closer", async ({ page }) => {
  await page.goto(lamp);
  const part = page.getByRole("region", { name: "3D view" });
  await part.scrollIntoViewIfNeeded();
  const model = part.getByRole("img", { name: /in 3D$/ });
  await expect(model).toBeVisible({ timeout: 20_000 });
  await model.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  let before = await look(model);
  const changed = async () => {
    await page.waitForTimeout(1300);
    const now = await look(model);
    expect(now).not.toBe(before);
    before = now;
  };
  const drag = async (x: number, y: number) => {
    const box = await model.boundingBox();
    if (!box) throw new Error("No model");
    const [a, b] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(a, b);
    await page.mouse.down();
    await page.mouse.move(a + x, b + y, { steps: 6 });
    await page.mouse.up();
  };
  await drag(120, 60);
  await changed();
  await part.getByRole("button", { name: "Move it" }).click();
  await drag(120, -40);
  await changed();
  await part.getByRole("button", { name: "Closer" }).click();
  await changed();
  await model.focus();
  await page.keyboard.press("-");
  await changed();
  await page.keyboard.press("ArrowLeft");
  await changed();
  await part.getByRole("button", { name: "Start again" }).click();
  await changed();
});

test("a product with photos only has no 3D view", async ({ page }) => {
  await page.goto("/browse?shop=clay-grain");
  await page
    .getByRole("main")
    .getByRole("listitem")
    .getByRole("link")
    .first()
    .click();
  await page.waitForURL("**/products/**");
  await expect(page.getByRole("button", { name: /look closer/ })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("region", { name: "3D view" })).toHaveCount(0);
});

test.describe("on a phone", () => {
  const { userAgent, isMobile, hasTouch } = devices["Pixel 7"];
  const viewport = { width: 360, height: 740 };
  test.use({ viewport, userAgent, isMobile, hasTouch });

  test("the page fits, and a finger can scroll past the 3D view", async ({
    page,
  }) => {
    await page.goto(lamp);
    await more(page).tap();
    await expect(count(page)).toHaveValue("2");
    const part = page.getByRole("region", { name: "3D view" });
    await part.scrollIntoViewIfNeeded();
    const canvas = part.locator("canvas");
    await expect(canvas).toHaveCSS("touch-action", "pan-y");
    await part.getByRole("button", { name: "Move it" }).tap();
    await expect(canvas).toHaveCSS("touch-action", "none");
    const over = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
  });
});
