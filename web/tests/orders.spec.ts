import { randomUUID } from "node:crypto";
import {
  type APIRequestContext,
  devices,
  expect,
  type Page,
  test,
} from "@playwright/test";
import {
  api,
  bearer,
  enter,
  type OwnShop,
  openShop,
  password,
  post,
  sell,
  storeKey,
} from "./own-shop";

// What a vendor does with the orders of their shop, and how they get paid.
let shop: OwnShop;
let mug: string;
let bowl: string;
let customer: Record<string, string>;
let errors: string[];

/** Orders this many mugs, and a bowl if asked. */
async function buy(request: APIRequestContext, mugs: number, bowls = 0) {
  const items = [
    { offer: mug, count: mugs },
    { offer: bowl, count: bowls },
  ].filter((item) => item.count);
  return request.post(`${api}/storefront/checkout`, {
    headers: customer,
    data: {
      key: randomUUID(),
      items,
      total: (mugs + bowls) * 20 + 5,
      method: "card",
      address: {
        name: "Sam de Vries",
        street: "1 Test Street",
        city: "Springfield",
        postcode: "10001",
        country: "us",
      },
    },
  });
}

test.beforeEach(async ({ page, request, baseURL }) => {
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  shop = await openShop(request, `orders-${id}@example.com`, `Shop ${id}`);
  [mug = "", bowl = ""] = await sell(request, shop, ["Mug", "Bowl"]);
  const account = { email: `buys-${id}@example.com`, password };
  const fresh = await post(
    request,
    "/auth/customer/emailpass/register",
    account,
  );
  await post(
    request,
    "/store/customers",
    { email: account.email, first_name: "Sam" },
    { ...(await storeKey(request)), ...bearer(fresh.token) },
  );
  const { token } = await post(request, "/auth/customer/emailpass", account);
  customer = bearer(token);
  await enter(page, shop, baseURL);
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

const column = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const status = (page: Page) => page.getByRole("main").getByRole("status");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

test("orders move from the shelf to the courier", async ({ page, request }) => {
  await page.goto("/vendor/orders");
  await expect(heading(page)).toHaveText("No orders yet");
  expect((await buy(request, 2, 1)).status()).toBe(201);
  expect((await buy(request, 1)).status()).toBe(201);
  await page.reload();
  await expect(heading(page)).toHaveText("2 orders to pack");

  // Dragging with a mouse, first onto nothing.
  const pack = column(page, "To pack");
  const packed = column(page, "Packed");
  const sent = column(page, "With the courier");
  const first = pack.getByRole("listitem").filter({ hasText: "Bowl" });
  await expect(first).toContainText("1 × Bowl and 2 × Mug");
  await expect(first).toContainText("Send by tomorrow");
  const from = await first.boundingBox();
  const to = await packed.boundingBox();
  if (!from || !to) throw new Error("Nothing to drag");
  const drag = async (x: number, y: number) => {
    await page.mouse.move(from.x + 30, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(x - 40, y, { steps: 4 });
    await page.mouse.move(x, y, { steps: 4 });
    await page.mouse.up();
  };
  await drag(to.x + 100, to.y - 60);
  await expect(heading(page)).toHaveText("2 orders to pack");
  await expect(first).toBeVisible();
  await page.waitForTimeout(700);
  await drag(to.x + 100, to.y + 200);
  await expect(packed.getByRole("listitem")).toContainText("Bowl");
  await expect(heading(page)).toHaveText("1 order to pack");
  await expect(status(page)).toContainText("is packed");

  // A mistake can be taken back while the parcel is still here.
  await packed.getByRole("button", { name: "Address" }).click();
  await expect(packed).toContainText("1 Test Street");
  await packed.getByRole("button", { name: "Not packed yet" }).click();
  await expect(heading(page)).toHaveText("2 orders to pack");

  // The same with the keyboard, which follows the order.
  await expect(status(page)).toContainText("back to be packed");
  await first.getByRole("button", { name: "Mark as packed" }).focus();
  await page.keyboard.press("Enter");
  await expect(status(page)).toContainText("is packed");
  await expect(
    packed.getByRole("button", { name: "Hand to courier" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status(page)).toContainText("got an email");
  await expect(sent.getByRole("listitem")).toContainText("Arrives");

  // It is still so after a reload, and a double click shows where it went.
  await page.reload();
  await expect(sent.getByRole("listitem")).toContainText("Bowl");
  await expect(sent.getByText("1 Test Street")).toBeHidden();
  await sent.getByText("2 × Mug").dblclick();
  await expect(sent.getByText("1 Test Street")).toBeVisible();
});

test("a move that is refused goes back", async ({ page, request }) => {
  await buy(request, 1);
  await page.goto("/vendor/orders");
  await expect(heading(page)).toHaveText("1 order to pack");
  await page.route("**/vendor/orders", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await page.getByRole("button", { name: "Mark as packed" }).click();
  await expect(status(page)).toContainText("can't reach");
  await expect(heading(page)).toHaveText("1 order to pack");
});

test("a vendor turns a way to pay on and off", async ({ page, request }) => {
  await page.goto("/vendor/payments");
  const card = page.getByRole("button", { name: "Card", exact: true });
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await expect(status(page)).toContainText("can choose card");
  for (const name of ["PayPal", "Cash on delivery"])
    await expect(page.getByRole("button", { name })).toBeDisabled();

  const saved = () =>
    page.waitForResponse((r) => r.request().method() === "POST");
  await Promise.all([saved(), card.click()]);
  await expect(status(page)).toContainText("nobody can buy");
  expect((await buy(request, 1)).status()).toBe(400);
  await page.reload();
  await expect(card).toHaveAttribute("aria-pressed", "false");
  await Promise.all([saved(), card.click()]);
  await expect(status(page)).toContainText("can choose card");
  expect((await buy(request, 1)).status()).toBe(201);
});

test("only the vendor of an open shop gets in", async ({ page }) => {
  await page.context().clearCookies();
  for (const path of ["orders", "payments"]) {
    await page.goto(`/vendor/${path}`);
    await expect(page).toHaveURL(/\/join\?as=vendor/);
  }
});

test.describe("on a phone", () => {
  const { viewport, userAgent, isMobile, hasTouch } = devices["Pixel 7"];
  test.use({ viewport, userAgent, isMobile, hasTouch });

  test("orders move with a tap, and a finger on them scrolls", async ({
    page,
    request,
  }) => {
    await buy(request, 1);
    await page.goto("/vendor/orders");
    const order = page.getByRole("listitem");
    await expect(order).toHaveCSS("touch-action", "auto");
    await order.getByRole("button", { name: "Mark as packed" }).tap();
    await expect(column(page, "Packed").getByRole("listitem")).toBeVisible();
    await expect(status(page)).toContainText("is packed");
    await page.setViewportSize({ width: 360, height: 740 });
    for (const path of ["orders", "payments", "products"]) {
      await page.goto(`/vendor/${path}`);
      await expect(heading(page)).toBeVisible();
      const over = await page.evaluate(() =>
        Math.max(
          ...[document.documentElement, document.querySelector("nav")].map(
            (el) => (el ? el.scrollWidth - el.clientWidth : 0),
          ),
        ),
      );
      expect(over, path).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("with reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("orders change column without flying", async ({ page, request }) => {
    await buy(request, 1);
    await page.goto("/vendor/orders");
    await page.getByRole("button", { name: "Mark as packed" }).click();
    const order = column(page, "Packed").getByRole("listitem");
    await expect(order).toBeVisible();
    await expect(status(page)).toContainText("is packed");
    await expect(order).toHaveCSS("transform", "none");
  });
});
