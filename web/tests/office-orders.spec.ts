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
  type OwnShop,
  openShop,
  password,
  post,
  sell,
  storeKey,
} from "./own-shop";

// What an admin does with orders, shops from the inside, ways to pay, customers and other admins.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36);
const buyer = `sam-${run}@example.com`;
let shop: OwnShop;
let mug: string;
let customer: Record<string, string>;
let errors: string[];

async function openOffice(page: Page) {
  await page.goto("/office");
  await page.getByLabel("Email", { exact: true }).fill("office@example.com");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
}

const part = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

async function buy(request: APIRequestContext, count: number) {
  const answer = await request.post(`${api}/storefront/checkout`, {
    headers: customer,
    data: {
      key: randomUUID(),
      items: [{ offer: mug, count }],
      total: count * 20 + 5,
      method: "card",
      address: {
        name: "Sam de Vries",
        street: "1 Test Street",
        city: "Springfield",
        postcode: "10001",
        country: "ps",
      },
    },
  });
  expect(answer.status()).toBe(201);
}

/** Opens the newest order of this run's customer. */
async function openOrder(page: Page) {
  const orders = page.locator("#orders");
  await orders.getByLabel("Find an order").fill(buyer);
  await expect(orders.getByText(buyer).first()).toBeVisible();
  const order = orders.locator("li[aria-label^='Order ']").first();
  await expect(order).toContainText(buyer);
  await order.getByRole("button").first().click();
  await page.waitForTimeout(400); // the row unfolds
  return order;
}

test.beforeAll(async ({ request }) => {
  shop = await openShop(request, `kiln-${run}@example.com`, `Kiln ${run}`);
  [mug = ""] = await sell(request, shop, [`Mug ${run}`]);
  const account = { email: buyer, password };
  const fresh = await post(
    request,
    "/auth/customer/emailpass/register",
    account,
  );
  await post(
    request,
    "/store/customers",
    { email: buyer, first_name: "Sam" },
    { ...(await storeKey(request)), ...bearer(fresh.token) },
  );
  const { token } = await post(request, "/auth/customer/emailpass", account);
  customer = bearer(token);
});
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

test("a parcel goes from the shop to the door", async ({ page, request }) => {
  await buy(request, 1);
  await openOffice(page);
  const order = await openOrder(page);

  await order.getByLabel("Street").fill("9 Other Street");
  await order.getByRole("button", { name: "Save the address" }).click();
  await expect(order.getByText("Saved.")).toBeVisible();

  // Dragged two stops along, to the courier.
  const parcel = order.getByTitle("Drag the parcel along");
  await parcel.scrollIntoViewIfNeeded();
  const from = await parcel.boundingBox();
  const to = await order
    .getByRole("button", { name: "Move to: With the courier" })
    .boundingBox();
  if (!from || !to) throw new Error("Nothing to drag");
  await page.mouse.move(from.x + 10, from.y + 18);
  await page.mouse.down();
  await page.mouse.move(to.x, from.y + 18, { steps: 8 });
  await page.mouse.move(to.x + to.width / 2 - 14, from.y + 18, { steps: 4 });
  await page.mouse.up();
  await expect(
    order.getByRole("button", { name: "With the courier", exact: true }),
  ).toBeVisible();
  // What the courier has can't be cancelled, and its address is fixed.
  await expect(
    order.getByRole("button", { name: "Cancel the order" }),
  ).toBeHidden();
  await expect(order.getByText("9 Other Street")).toBeVisible();

  await order.getByRole("button", { name: "Move to: At the door" }).click();
  await expect(
    order.getByRole("button", { name: "At the door", exact: true }),
  ).toBeVisible();
  await expect(part(page, "What admins did")).toContainText(
    /moved Order \d+: at the door/,
  );
});

test("money goes back in part, and a cancelled order gives back the rest", async ({
  page,
  request,
}) => {
  await buy(request, 2);
  await openOffice(page);
  const order = await openOrder(page);
  await order.getByRole("button", { name: "Give money back" }).click();
  await order.getByLabel(/Amount in/).fill("999");
  await order.getByRole("button", { name: "It arrived broken" }).click();
  await order.getByRole("button", { name: "Give back ₪999" }).click();
  await expect(order.getByText("more than what is left")).toBeVisible();
  await order.getByRole("button", { name: `One Mug ${run}, ₪20` }).click();
  await order.getByRole("button", { name: "Give back ₪20.00" }).click();
  await expect(order.getByText("Paid ₪45, ₪20 given back")).toBeVisible();

  await order.getByRole("button", { name: "Cancel the order" }).click();
  await order.getByRole("button", { name: "The shop can't send it" }).click();
  await order.getByRole("button", { name: /^Cancel it/ }).click();
  await expect(order.getByText("This order was cancelled")).toContainText(
    "₪45 given back",
  );
});

test("an admin works inside a shop and finds the way back", async ({
  page,
}) => {
  await openOffice(page);
  const shops = part(page, "Shops");
  await shops.getByLabel("Find a shop").fill(run);
  const row = shops.getByRole("listitem", { name: `Kiln ${run}` });
  await row.getByRole("button").first().click();
  await row.getByRole("button", { name: `Products of Kiln ${run}` }).click();

  const strip = page.getByRole("complementary", {
    name: "You are an admin here",
  });
  await expect(strip).toContainText(`You are in Kiln ${run}`);
  await page
    .getByRole("button", { name: /^One more/ })
    .first()
    .click();
  await expect(page.getByRole("textbox", { name: /stock/i })).toHaveValue("5");
  // Several presses are saved as one, a moment later.
  await page.waitForTimeout(1500);
  await page.goto("/vendor/payments");
  const card = page.getByRole("button", { name: "Card" });
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("status")).toContainText("Turn on at least one");
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(500); // the last press is saved

  // The shop's own page works too.
  await page
    .getByRole("navigation", { name: "Your shop" })
    .getByRole("link", { name: `Kiln ${run}` })
    .click();
  await page.getByRole("button", { name: "Close for a while" }).click();
  await expect(page.getByText("Your shutter is down.")).toBeVisible();
  await page.getByRole("button", { name: "Open the shop" }).click();
  await expect(page.getByText("People can buy from you again.")).toBeVisible();

  await strip.getByRole("link", { name: "Back to the office" }).click();
  const log = part(page, "What admins did");
  await expect(log).toContainText(`set the ways to pay at Kiln ${run}: card`);
  await expect(log).toContainText(`changed the product Mug ${run}: stock`);
  await expect(log).toContainText(
    `changed the shop Kiln ${run}: whether it is closed for a while`,
  );
});

test("card can be turned off for the whole market", async ({
  page,
  request,
}) => {
  const offered = async () => {
    const answer = await request.get(`${api}/storefront/checkout`, {
      headers: customer,
    });
    return (await answer.json()).methods.some(
      (m: { id: string }) => m.id === "card",
    );
  };
  await openOffice(page);
  const ways = part(page, "Ways to pay");
  await expect(ways.getByRole("switch", { name: "PayPal" })).toBeDisabled();
  const card = ways.getByRole("switch", { name: "Card" });
  await card.click();
  await expect(card).not.toBeChecked();
  await expect.poll(offered).toBe(false);
  await card.click();
  await expect(card).toBeChecked();
  await expect.poll(offered).toBe(true);
});

test("another admin joins with the link, and can be removed", async ({
  page,
  browser,
}) => {
  await openOffice(page);
  const email = `second-${run}@example.com`;
  const admins = part(page, "Admins");
  await admins.getByLabel("Email of a new admin").fill(email);
  await admins.getByRole("button", { name: "Ask them" }).click();
  const row = admins.getByRole("listitem", { name: email });
  await expect(row).toContainText("The link works until");
  // Without a secure address the browser has no clipboard, so the test catches what is copied.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => (document.title = text) },
    });
  });
  await row.getByRole("button", { name: "Copy the link" }).click();
  await expect(row.getByRole("button", { name: "Copied" })).toBeVisible();
  const link = await page.title();

  const other = await (await browser.newContext()).newPage();
  await other.goto(new URL(link).pathname + new URL(link).hash);
  await other.getByLabel("Email").fill(email);
  await other.getByLabel("Password", { exact: true }).fill(password);
  await other.getByRole("button", { name: "Open the office" }).click();
  await expect(
    other.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();

  await page.reload();
  await row.getByRole("button", { name: "Remove", exact: true }).click();
  await row.getByRole("button", { name: "Remove this admin" }).click();
  await expect(row).toBeHidden();
  await other.reload();
  await expect(
    other.getByRole("heading", { name: "Market office" }),
  ).toBeVisible();
});

test("a customer's orders, name and account", async ({ page }) => {
  await openOffice(page);
  const customers = part(page, "Customers");
  await customers.getByLabel("Find a customer").fill(buyer);
  const row = customers.getByRole("listitem", { name: buyer });
  await row.getByRole("button").first().click();
  await row.getByLabel("Name").fill("Sam Vries");
  await row.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row.locator("strong").first()).toHaveText("Sam Vries");

  await row.getByRole("button", { name: "See their orders" }).click();
  const orders = part(page, "Orders of Sam Vries");
  await expect(orders.locator("li[aria-label^='Order ']")).toHaveCount(2);

  await row.getByRole("button", { name: "Delete the account" }).click();
  await row.getByRole("button", { name: "Delete it for good" }).click();
  await expect(row).toBeHidden();
});

test("orders fit a phone, also with one opened", async ({ browser }) => {
  const page = await (await browser.newContext(devices["iPhone 13"])).newPage();
  await openOffice(page);
  await page.locator("#orders").getByLabel("Find an order").fill(run);
  const order = page.locator("#orders li[aria-label^='Order ']").last();
  await expect(order).toContainText(run);
  await order.getByRole("button").first().tap();
  await expect(
    order.getByRole("button", { name: "At the door", exact: true }),
  ).toBeVisible();
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(wide).toBeLessThanOrEqual(0);
});
