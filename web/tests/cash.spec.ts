import { randomBytes } from "node:crypto";
import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import {
  bearer,
  enter,
  type OwnShop,
  openAccount,
  openShop,
  order,
  post,
  sell,
  signInOffice,
} from "./own-shop";

// Paying at the door: the customer chooses it, the shop collects it, and the market gets its commission.
let shop: OwnShop;
let mug: string;
let buyer: { token: string; email: string };
let errors: string[];

const inShop = () => ({ ...bearer(shop.token), "x-seller-id": shop.id });
const status = (page: Page) => page.getByRole("main").getByRole("status");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const column = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

/** Orders this many mugs in cash, and hands them to the courier. */
async function sendOrder(request: APIRequestContext, count: number) {
  const items = [{ offer: mug, count }];
  const answer = await order(request, bearer(buyer.token), items, "cash");
  expect(answer.status(), await answer.text()).toBe(201);
  const { parcels } = await (
    await request.get(
      `${process.env.API_URL ?? "http://browser-test-backend:9000"}/vendor/parcels`,
      { headers: inShop() },
    )
  ).json();
  const { id } = parcels.find((p: { stage: string }) => p.stage === "waiting");
  await post(request, `/vendor/parcels/${id}`, { stage: "sent" }, inShop());
}

test.beforeEach(async ({ page, request }) => {
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  shop = await openShop(request, `cash-${id}@example.com`, `Cash ${id}`);
  [mug = ""] = await sell(request, shop, ["Mug"]);
  const email = `pays-${id}@example.com`;
  buyer = { email, token: await openAccount(request, email, "Sam") };
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

test("a customer pays at the door of a shop that takes cash", async ({
  page,
  baseURL,
}) => {
  await enter(page, shop, baseURL);
  await page.goto("/vendor/payments");
  await expect(heading(page)).toHaveText("How customers pay you");
  await page.getByRole("button", { name: "Cash on delivery" }).click();
  await expect(heading(page)).toHaveText("You owe the market nothing");

  await enter(page, buyer, baseURL);
  const one = randomBytes(16).toString("hex");
  await page.goto(`/bag/pay?buy=${mug}&count=2&order=${one}`);
  await page.getByRole("button", { name: /^Cash on delivery/ }).click();
  const total = page.getByRole("main");
  await expect(total).toContainText("You pay at your door");
  await expect(total).not.toContainText("test payments");
  await page.getByLabel("Street and building").fill("1 Test Street");
  await page.getByLabel("City").fill("Ramallah");
  await page.getByRole("button", { name: "Place the order" }).click();
  await expect(page).toHaveURL(/\/orders\//);
  await expect(page.getByRole("main")).toContainText(
    "Have ₪45 in cash ready for the courier",
  );
});

test("a shop puts the money in its tin, or gets the parcel back", async ({
  page,
  request,
  baseURL,
}) => {
  await post(request, "/vendor/payments", { methods: ["cash"] }, inShop());
  await sendOrder(request, 2);
  await sendOrder(request, 1);
  await enter(page, shop, baseURL);
  await page.goto("/vendor/orders");
  const sent = column(page, "With the courier");
  const tin = column(page, "Cash tin");
  await expect(tin).toContainText("₪0");
  const two = sent.getByRole("listitem").filter({ hasText: "2 × Mug" });
  await expect(two).toContainText("₪45 in cash at the door");

  // The tin comes into view for an order, also on a low screen.
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.waitForTimeout(700);
  const from = await two.boundingBox();
  if (!from) throw new Error("Nothing to drag");
  await page.mouse.move(from.x + 30, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 60, { steps: 5 });
  await expect(tin).toBeInViewport({ ratio: 0.9 });
  const to = await tin.boundingBox();
  if (!to) throw new Error("No tin to drop it in");
  await page.mouse.move(to.x + 100, to.y + 30, { steps: 5 });
  await page.mouse.move(to.x + 200, to.y + 60, { steps: 5 });
  await expect(tin).toHaveAttribute("data-over", "true");
  await page.mouse.up();
  await expect(status(page)).toContainText("is paid");
  await expect(tin).toContainText("₪45");

  // The other one comes back. That ends the order, so it asks once more.
  const other = sent.getByRole("listitem");
  await other.getByRole("button", { name: "They didn't take it" }).click();
  await other.getByRole("button", { name: "Go back" }).click();
  await other.getByRole("button", { name: "They didn't take it" }).click();
  await other.getByRole("button", { name: "Yes, cancel the order" }).click();
  await expect(status(page)).toContainText("is cancelled");
  await expect(status(page)).toBeFocused();
  await page.reload();
  await expect(tin).toContainText("₪45");
  await expect(sent.getByRole("listitem")).toHaveCount(0);
});

test("a shop sends its commission, and the market finds it", async ({
  page,
  request,
  baseURL,
}) => {
  await post(request, "/vendor/payments", { methods: ["cash"] }, inShop());
  const token = await signInOffice(request);
  const where = "Bank of Test, account 123";
  await post(request, "/admin/cash", { limit: 500, where: "" }, bearer(token));
  await sendOrder(request, 2);
  await enter(page, shop, baseURL);
  await page.goto("/vendor/orders");
  await page.getByRole("button", { name: "I have the cash" }).click();
  await expect(status(page)).toContainText("is paid");

  await enter(page, { token, email: "office@example.com" }, baseURL);
  await page.goto("/office");
  const cash = page.locator("#cash");
  await cash.getByLabel(/Where shops send it/).fill(where);
  await cash.getByRole("slider").fill("450");
  await cash.getByRole("button", { name: "Save" }).click();
  await expect(
    cash.getByRole("button", { name: /^(Save|One moment)$/ }),
  ).toBeHidden();

  await enter(page, shop, baseURL);
  await page.goto("/vendor/payments");
  await expect(heading(page)).toHaveText("You owe the market ₪4");
  const main = page.getByRole("main");
  await expect(main).toContainText("At ₪450");
  await expect(main).toContainText(where);
  await expect(main).toContainText("₪40 of it is for the goods, and 10%");
  const send = page.getByRole("button", { name: "I sent ₪4" });
  await send.click();
  await expect(heading(page)).toHaveText("₪4 is on its way to the market");
  await page.getByRole("button", { name: "I haven't sent it" }).click();
  await send.click();
  await expect(heading(page)).toHaveText("₪4 is on its way to the market");

  await enter(page, { token, email: "office@example.com" }, baseURL);
  await page.goto("/office");
  const row = cash
    .getByRole("listitem")
    .filter({ hasText: `Cash ${shopName()}` });
  await expect(row).toContainText("Says that it sent ₪4");
  await row.getByRole("button", { name: "It arrived" }).click();
  await expect(cash.getByRole("status")).toContainText("paid ₪4");
  await expect(row).toContainText("Nothing owed");
  await post(request, "/admin/cash", { limit: 500, where: "" }, bearer(token));
});

const shopName = () => shop.email.slice("cash-".length).split("@")[0] ?? "";
