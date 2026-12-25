import {
  type APIRequestContext,
  type Browser,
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
  openAccount,
  openShop,
  order,
  post,
  sell,
  signInOffice,
} from "./own-shop";

// What happens after a parcel left: it arrives, things go back, people write to each other, and an admin decides.
let shop: OwnShop;
let customer: { token: string; email: string };
let offers: string[];
let name: string;
let errors: string[];
let base: string;

const watch = (page: Page) =>
  page.on("pageerror", (error) => errors.push(error.message));

test.beforeEach(async ({ page, request, baseURL }) => {
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  base = baseURL ?? "";
  name = `Kiln ${id}`;
  shop = await openShop(request, `after-${id}@example.com`, name);
  offers = await sell(request, shop, ["Mug", "Bowl"]);
  const email = `sam-${id}@example.com`;
  const token = await openAccount(request, email, "Sam de Vries");
  customer = { token, email };
  errors = [];
  watch(page);
  await enter(page, customer, base);
});
test.afterEach(() => expect(errors).toEqual([]));

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const part = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const fits = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(0);

/** Two mugs and a bowl that already left the shop. Gives the address of the order. */
async function buy(request: APIRequestContext, stage = "sent") {
  const [mug = "", bowl = ""] = offers;
  const made = await order(request, bearer(customer.token), [
    { offer: mug, count: 2 },
    { offer: bowl, count: 1 },
  ]);
  expect(made.status()).toBe(201);
  const headers = { ...bearer(shop.token), "x-seller-id": shop.id };
  const { parcels } = await (
    await request.get(`${api}/vendor/parcels`, { headers })
  ).json();
  const { id } = parcels[0];
  for (const to of ["packed", "sent"])
    await post(request, `/vendor/parcels/${id}`, { stage: to }, headers);
  if (stage === "here")
    await post(
      request,
      `/storefront/parcels/${id}`,
      { arrived: true },
      bearer(customer.token),
    );
  const { orders } = await (
    await request.get(`${api}/storefront/orders`, {
      headers: bearer(customer.token),
    })
  ).json();
  return { id, page: `/orders/${orders[0].id}`, parcel: orders[0].parcels[0] };
}

/** Another window, for the other side. */
async function openAs(
  browser: Browser,
  who: { token: string; email: string },
  path: string,
) {
  const page = await (await browser.newContext()).newPage();
  watch(page);
  await enter(page, who, base);
  await page.goto(base + path);
  return page;
}

async function pull(page: Page, what: string, by: number) {
  const thing = page.locator(what).first();
  await thing.scrollIntoViewIfNeeded();
  const from = await thing.boundingBox();
  if (!from) throw new Error(`No ${what}`);
  const x = from.x + from.width / 2;
  const y = from.y + from.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by, y, { steps: 8 });
  await page.mouse.up();
}

const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test("a parcel is dragged to the door, and a broken mug goes back", async ({
  page,
  request,
  browser,
}) => {
  const vendor = await openAs(browser, shop, "/vendor/returns");
  await expect(heading(vendor)).toHaveText("Nothing is coming back");
  await vendor.getByLabel("Where the boxes go").fill("14 Clay Road, Ramallah");
  await vendor.getByRole("slider").fill("45");
  await vendor.getByRole("button", { name: "Save" }).click();
  await expect(vendor.getByRole("button", { name: "Saved" })).toBeVisible();

  const { page: address } = await buy(request);
  await page.goto(address);
  await expect(heading(page)).toHaveText(
    "One parcel is on the way to your door",
  );
  await page.waitForTimeout(1500); // the box travels to where it is now
  // A little pull is not enough.
  await pull(page, "[data-box]", 60);
  await expect(heading(page)).toHaveText(
    "One parcel is on the way to your door",
  );
  await page.waitForTimeout(800);
  await pull(page, "[data-box]", 500);
  await expect(heading(page)).toHaveText("Your parcel is here");
  await page.getByRole("button", { name: "Not here yet" }).click();
  await expect(heading(page)).toHaveText(
    "One parcel is on the way to your door",
  );
  await page.getByRole("button", { name: "It is here" }).click();
  await expect(heading(page)).toHaveText("Your parcel is here");

  await page.getByRole("link", { name: "Send something back" }).click();
  await expect(heading(page)).toHaveText(`What goes back to ${name}?`);
  await page.getByRole("button", { name: "Pack the box" }).click();
  const problem = page.getByRole("complementary").getByRole("alert");
  await expect(problem).toHaveText("Put something in the box first.");
  await page
    .getByRole("button", { name: /^Mug/ })
    .dragTo(page.getByText("Drop it in here"));
  await expect(page.getByText("One thing in the box")).toBeVisible();
  await page.getByRole("button", { name: /^Bowl/ }).click();
  await expect(page.getByText("Two things in the box")).toBeVisible();
  await page.getByRole("img", { name: "Bowl" }).dblclick();
  await expect(page.getByText("One thing in the box")).toBeVisible();
  await page.getByRole("button", { name: "Pack the box" }).click();
  await expect(problem).toHaveText("Say why this goes back: Mug.");

  const sums = page.getByRole("complementary");
  await page.getByRole("button", { name: "I changed my mind" }).click();
  await expect(sums).toContainText("You get back₪20");
  await page.getByRole("button", { name: "It arrived broken" }).click();
  await expect(sums).toContainText("You get back₪25");
  await page.getByRole("button", { name: "One more Mug" }).click();
  await expect(sums).toContainText("You get back₪45");
  await page.getByLabel("What is wrong with it?").fill("Both have a chip.");
  await page
    .getByLabel("Add a photo")
    .setInputFiles({ name: "chip.png", mimeType: "image/png", buffer: pixel });
  await expect(page.getByText("Photo added")).toBeVisible();
  await page.getByRole("button", { name: "Pack the box" }).click();

  await expect(heading(page)).toHaveText("Tape it shut and write this on it");
  await expect(page.getByText("14 Clay Road, Ramallah")).toBeVisible();
  await page.waitForTimeout(600);
  await pull(page, "[data-roll]", 700);
  await expect(heading(page)).toHaveText("It is on its way back");
  await page.getByRole("button", { name: "I haven't sent it yet" }).click();
  await expect(heading(page)).toHaveText("Tape it shut and write this on it");
  await page.getByRole("button", { name: "I have sent it" }).click();
  await expect(heading(page)).toHaveText("It is on its way back");

  await vendor.reload();
  await expect(heading(vendor)).toHaveText("One box is coming back");
  await vendor.getByRole("button", { name: "The box is here" }).click();
  await expect(heading(vendor)).toHaveText("One box is here");
  await expect(vendor.getByText("Both have a chip.")).toBeVisible();
  await expect(
    vendor.getByRole("img", { name: "Photo from Sam" }),
  ).toBeVisible();
  await expect(
    vendor.getByRole("button", { name: "Unpack it first" }),
  ).toBeDisabled();
  await vendor
    .getByRole("img", { name: "2 × Mug" })
    .dragTo(part(vendor, "Set aside"));
  await vendor.getByRole("button", { name: "Give ₪45 back" }).click();
  await expect(vendor.getByText("Sam gets ₪45 back.")).toBeVisible();
  await expect(heading(vendor)).toHaveText("Nothing is coming back");

  await page.reload();
  await expect(heading(page)).toHaveText("You got your money back");
  await page.goto("/account");
  await expect(page.getByText("₪45 came back")).toBeVisible();
});

test("a shop that doesn't agree leaves it to an admin", async ({
  request,
  browser,
}) => {
  const { id, parcel } = await buy(request, "here");
  const mine = bearer(customer.token);
  const box = await post(
    request,
    "/storefront/returns",
    {
      order: id,
      items: [{ id: parcel.items[0].id, count: 1, reason: "mind" }],
    },
    mine,
  );
  await post(request, `/storefront/returns/${box.id}`, { to: "sent" }, mine);

  const vendor = await openAs(browser, shop, "/vendor/returns");
  await vendor.getByRole("button", { name: "The box is here" }).click();
  await vendor.getByRole("button", { name: "Something isn't right" }).click();
  await vendor.getByLabel(/What did you find/).fill("The box was empty.");
  await vendor.getByRole("button", { name: "Let the market decide" }).click();
  await expect(heading(vendor)).toHaveText("The market is deciding");

  const token = await signInOffice(request);
  const office = await openAs(
    browser,
    { token, email: "office@example.com" },
    "/office",
  );
  const problem = office.getByRole("listitem", {
    name: `Return ${parcel.number}-1`,
  });
  await expect(problem).toContainText("The box was empty.");
  await problem.getByRole("button", { name: "Ask the shop" }).click();
  await problem.getByRole("button", { name: /send a photo/ }).click();
  await problem.getByRole("button", { name: "Send the question" }).click();
  await expect(problem).toContainText("Waiting for the shop");

  await vendor.reload();
  await vendor.getByLabel("Your answer").fill("No, sorry.");
  await vendor.getByRole("button", { name: "Send the answer" }).click();
  await expect(
    vendor.getByText("You get an email when it is decided."),
  ).toBeVisible();

  await office.reload();
  await expect(problem).toContainText("The shop: No, sorry.");
  await problem.getByRole("button", { name: "Refund the buyer" }).click();
  await problem.getByRole("button", { name: /Give ₪20 back/ }).click();
  await expect(problem.getByRole("alert")).toHaveText(
    "Give a reason. They will read it.",
  );
  await problem.getByLabel(/^Why/).fill("There is no photo.");
  await problem.getByRole("button", { name: /Give ₪20 back/ }).click();
  await expect(problem).toBeHidden();

  const buyer = await openAs(browser, customer, `/returns/${box.id}`);
  await expect(heading(buyer)).toHaveText("You got your money back");
  await expect(buyer.getByText("There is no photo.")).toBeVisible();
});

test("a customer and a shop write to each other", async ({ page, browser }) => {
  await page.goto(`/messages?with=${shop.handle}`);
  const talk = part(page, `Messages with ${name}`);
  await talk
    .getByRole("button", { name: "Show Bowl in the message" })
    .dragTo(talk.getByLabel("Your message"));
  await expect(
    talk.getByRole("button", { name: "Leave it out" }),
  ).toBeVisible();
  await talk.getByLabel("Your message").fill("Can it go in the oven?");
  await page.keyboard.press("Enter");
  await expect(talk.getByRole("listitem").last()).toContainText(
    "Can it go in the oven?",
  );
  await expect(talk.getByLabel("Your message")).toHaveValue("");

  const vendor = await openAs(browser, shop, "/vendor/orders");
  await vendor.getByRole("link", { name: "Messages, 1" }).click();
  await expect(heading(vendor)).toHaveText("One to answer");
  const answer = part(vendor, "Messages with Sam V.");
  await expect(answer).toContainText("Can it go in the oven?");
  await expect(vendor.getByText(customer.email)).toHaveCount(0);
  await answer.getByLabel("Your message").fill("Up to 200 degrees.");
  await answer.getByRole("button", { name: "Send" }).click();
  await expect(heading(vendor)).toHaveText("Everyone has an answer");
  await answer.getByRole("button", { name: "Keep as a ready answer" }).click();
  await answer
    .getByRole("group", { name: "Ready answers" })
    .getByRole("button", { name: "Up to 200 degrees." })
    .click();
  await expect(answer.getByLabel("Your message")).toHaveValue(
    "Up to 200 degrees.",
  );

  // Nobody has to load the page again. Without the open line it would take up to 20 seconds.
  const soon = { timeout: 4000 };
  await expect(talk).toContainText("Up to 200 degrees.", soon);
  await talk.getByLabel("Your message").fill("And in the freezer?");
  await page.keyboard.press("Enter");
  await expect(answer).toContainText("And in the freezer?", soon);
  await expect(heading(vendor)).toHaveText("One to answer", soon);
});

test("the account shows what comes, what was bought, and who is followed", async ({
  page,
  request,
}) => {
  await buy(request, "here");
  await buy(request);
  await page.goto("/account");
  await expect(heading(page)).toHaveText("One parcel is on the way");
  await part(page, "Buy it again")
    .getByRole("listitem")
    .filter({ hasText: "Bowl" })
    .dragTo(page.getByRole("status", { name: "Bag" }));
  await expect(page.getByRole("status", { name: "Bag" })).toHaveText("Bag, 1");

  await page.getByRole("button", { name: /^Name/ }).click();
  await page.getByLabel("Your name").fill("Lina Mansour");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: /^Name/ })).toContainText(
    "Lina Mansour",
  );

  await page.goto(`/shops/${shop.handle}`);
  await page.getByRole("button", { name: "Follow shop" }).click();
  await expect(page.getByRole("button", { name: "Following" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.goto("/account");
  const followed = part(page, "Shops you follow");
  await followed.getByRole("link", { name }).dblclick();
  await expect(followed.getByRole("listitem")).toHaveCount(0);
  await followed.getByRole("button", { name: /again$/ }).click();
  await followed.getByRole("link", { name }).click();
  await page.waitForURL(`**/shops/${shop.handle}`);
});

test.describe("on a phone", () => {
  const { defaultBrowserType: _, ...phone } = devices["Pixel 7"];
  test.use({ ...phone, viewport: { width: 360, height: 740 } });

  test("every page fits, and pressing does what dragging does", async ({
    page,
    request,
  }) => {
    const { page: address } = await buy(request);
    await page.goto(address);
    await fits(page);
    await page.getByRole("button", { name: "It is here" }).click();
    await page.getByRole("link", { name: "Send something back" }).click();
    await page.getByRole("button", { name: /^Mug/ }).click();
    await page.getByRole("button", { name: "It arrived broken" }).click();
    await fits(page);
    await page.getByRole("button", { name: "Pack the box" }).click();
    await expect(heading(page)).toHaveText("Tape it shut and write this on it");
    // The shop hasn't said where the box goes.
    await expect(page.getByText("Wait for the address")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "I have sent it" }),
    ).toBeDisabled();
    await fits(page);
    await page.getByRole("button", { name: "Keep it after all" }).click();
    await page.waitForURL("**/account#orders");
    await fits(page);
    await page.goto(`/messages?with=${shop.handle}`);
    await fits(page);

    await enter(page, shop, base);
    for (const path of ["returns", "messages", "orders"]) {
      await page.goto(`/vendor/${path}`);
      await expect(
        page.getByRole("navigation").getByRole("link", { name: /Returns/ }),
      ).toBeAttached();
      await fits(page);
    }
  });
});
