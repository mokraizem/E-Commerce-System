import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
  test,
} from "@playwright/test";

const password = "test-only-password";
const admin = "office@example.com";

/** Packs one of the random products on the home page and returns its name. */
async function pack(page: Page) {
  const product = page
    .getByRole("region", { name: "One bag, several parcels" })
    .getByRole("listitem")
    .getByRole("button")
    .first();
  await product.click();
  return (await product.getAttribute("aria-label"))?.split(", ")[0] ?? "";
}
let id: string;

test.beforeEach(() => {
  id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
});

async function fill(page: Page, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values))
    await page.getByLabel(label, { exact: true }).fill(value);
}

async function join(page: Page, role: "buy" | "sell", email: string) {
  await page.goto(role === "sell" ? "/join?as=vendor" : "/join");
  await fill(page, { Name: "Sam", Email: email, Password: password });
  await page
    .getByRole("button", {
      name:
        role === "sell" ? "Create vendor account" : "Create customer account",
    })
    .click();
  await page.waitForURL(role === "sell" ? "**/vendor" : "/");
}

async function sendShop(page: Page, name: string) {
  await fill(page, {
    "Name on the sign": name,
    "Tell us what you will sell": "Bowls I throw at home",
  });
  // The box itself is hidden behind its label.
  await page.getByLabel("Kitchen", { exact: true }).check({ force: true });
  await page.getByRole("button", { name: "Send for approval" }).click();
  await expect(
    page.getByRole("heading", { name: "Almost there" }),
  ).toBeVisible();
}

test("a visitor fills a bag, then signs up in a window to pay", async ({
  page,
}) => {
  await page.goto("/");
  const packed = await pack(page);
  await page.getByRole("button", { name: "Check out" }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in to pay" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByAltText(packed)).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const bag = page.getByRole("status", { name: "Bag" });
  await expect(bag).toHaveText("Bag, 1");

  await page.getByRole("button", { name: "Check out" }).click();
  await dialog.getByRole("button", { name: "Create an account" }).click();
  await fill(page, {
    Name: "Sam",
    Email: `buyer-${id}@example.com`,
    Password: password,
  });
  await page.getByRole("button", { name: "Create account and go on" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(bag).toHaveText("Bag, 1");
  await page.getByRole("button", { name: "Check out" }).click();
  await page.waitForURL("**/bag");
  await expect(page.getByRole("region", { name: "In your bag" })).toContainText(
    packed,
  );
});

test("the window closes by dragging it down", async ({ page }) => {
  await page.goto("/");
  await pack(page);
  await page.getByRole("button", { name: "Check out" }).click();
  const handle = page.getByTitle("Drag down to close");
  await handle.hover(); // waits until the window stands still
  const box = await handle.boundingBox();
  if (!box) throw new Error("No handle");
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 260, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("a customer signs out and in again", async ({ page }) => {
  const email = `customer-${id}@example.com`;
  await join(page, "buy", email);
  await page.goto("/account");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Hello, Sam",
  );
  // Signing out is in the menu and nowhere else.
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
  await page.getByRole("button", { name: "Menu of Sam" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);

  await page.goto("/sign-in");
  await fill(page, { Email: email, Password: "wrong-password" });
  await page.getByRole("button", { name: "Sign in to buy" }).click();
  await expect(page.getByText("The email or password is wrong.")).toBeVisible();
  await fill(page, { Password: password });
  await page.getByRole("button", { name: "Sign in to buy" }).click();
  await page.waitForURL("/");
});

/** Signs an admin in and goes past older applications until this shop is on screen. */
async function openApplication(browser: Browser, name: string) {
  const office = await (await browser.newContext()).newPage();
  await office.goto("/office");
  await fill(office, { Email: admin, Password: password });
  await office.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(async () => {
    const first = office.getByRole("article");
    await expect(first).toBeVisible();
    if ((await first.getAttribute("aria-label")) !== name)
      await office.getByRole("button", { name: "Approve" }).click();
    await expect(office.getByRole("article", { name })).toBeVisible({
      timeout: 1000,
    });
  }).toPass();
  return office;
}

/** The newest email to this address, from the test mailbox. */
async function readMail(request: APIRequestContext, to: string) {
  const mailbox = "http://mail:8025/api/v1";
  let id = "";
  await expect(async () => {
    const found = await request.get(`${mailbox}/search?query=to:"${to}"`);
    id = (await found.json()).messages[0]?.ID;
    expect(id).toBeTruthy();
  }).toPass({ timeout: 10_000 });
  const mail = await request.get(`${mailbox}/message/${id}`);
  return (await mail.json()) as { Subject: string; Text: string };
}

test("a shop is declined with a reason, sent again and approved", async ({
  page,
  browser,
  request,
}) => {
  const email = `vendor-${id}@example.com`;
  const name = `Kiln ${id}`.slice(0, 18);
  await join(page, "sell", email);
  await sendShop(page, name.slice(0, -1));
  await page.getByRole("button", { name: "Change something" }).click();
  await sendShop(page, name);

  const office = await openApplication(browser, name);
  await office
    .getByTitle("Drag onto")
    .dragTo(office.getByRole("button", { name: "Decline" }));
  await office.getByRole("button", { name: "Decline and send this" }).click();
  await expect(office.getByText("Give a reason")).toBeVisible();
  await office.getByRole("button", { name: "The photos are unclear" }).click();
  await office.getByRole("button", { name: "Decline and send this" }).click();
  await expect(office.getByText(`${name} was declined.`)).toBeVisible();
  const declined = await readMail(request, email);
  expect(declined.Subject).toBe(`${name} is not approved yet`);
  expect(declined.Text).toContain("The photos are unclear.");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Not yet");
  await expect(page.getByText("The photos are unclear.")).toBeVisible();
  await page.getByRole("button", { name: "Change and send again" }).click();
  await sendShop(page, name);

  await office.reload();
  await expect(office.getByRole("article", { name })).toBeVisible();
  await office
    .getByTitle("Drag onto")
    .dragTo(office.getByRole("button", { name: "Approve" }));
  await expect(office.getByText(`${name} is open.`)).toBeVisible();
  await expect(async () => {
    expect((await readMail(request, email)).Subject).toBe(
      `${name} is approved`,
    );
  }).toPass();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "You are in",
  );
  await page.getByRole("link", { name: "See it as customers do" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
});

test("a forgotten password is replaced through the email", async ({
  page,
  request,
}) => {
  const email = `forgetful-${id}@example.com`;
  await join(page, "buy", email);
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await page.waitForURL("**/forgot-password");
  await fill(page, { Email: email });
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText(`If ${email} has an account`)).toBeVisible();

  const { Text } = await readMail(request, email);
  const link = Text.match(/http\S+/)?.[0] ?? "";
  const change = async (value: string) => {
    await page.goto(link);
    await fill(page, { Password: value });
    await page.getByRole("button", { name: "Save and sign in" }).click();
  };
  await change("a-new-password");
  await page.waitForURL("/");

  // The link works once.
  await change("another-password");
  await expect(page.getByText("This link is too old")).toBeVisible();
});

test("nobody reaches a page that isn't theirs", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/vendor");
  await expect(page).toHaveURL(/\/join\?as=vendor/);

  await join(page, "buy", `curious-${id}@example.com`);
  await page.goto("/vendor");
  await expect(page).toHaveURL(/\/join\?as=vendor/);
  await page.goto("/office");
  await expect(
    page.getByRole("heading", { name: "Market office" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);

  // A made-up session is worth nothing, whatever role it claims.
  const claims = Buffer.from(
    JSON.stringify({ actor_type: "user", actor_id: "user_1" }),
  ).toString("base64url");
  await page.context().addCookies([
    {
      name: "session",
      value: encodeURIComponent(
        JSON.stringify({ token: `x.${claims}.x`, email: admin, name: "" }),
      ),
      url: "http://localhost:3000",
    },
  ]);
  await page.goto("/office");
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
});

test("admins can't sign in on the public pages, nor customers in the office", async ({
  page,
}) => {
  for (const as of ["customer", "vendor"]) {
    await page.goto(`/sign-in?as=${as}`);
    await fill(page, { Email: admin, Password: password });
    await page.getByRole("button", { name: /^Sign in to/ }).click();
    await expect(
      page.getByText("The email or password is wrong."),
    ).toBeVisible();
  }
  const email = `outsider-${id}@example.com`;
  await join(page, "buy", email);
  await page.goto("/office");
  await fill(page, { Email: email, Password: password });
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("The email or password is wrong.")).toBeVisible();
});

test("the top bar leads to signing in, registering and your own page", async ({
  page,
}) => {
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Main" });
  await bar.getByRole("link", { name: "Sign in" }).click();
  await page.waitForURL("**/sign-in");
  await bar.getByRole("link", { name: "Register" }).click();
  await page.waitForURL("**/join");
  await join(page, "buy", `bar-${id}@example.com`);
  await expect(bar.getByRole("link", { name: "Register" })).toHaveCount(0);
  await bar.getByRole("link", { name: "My account" }).click();
  await page.waitForURL("**/account");
});

test("a file that isn't a photo never opens on the site", async ({
  request,
}) => {
  const email = `files-${id}@example.com`;
  const api = "http://browser-test-backend:9000";
  const signIn = async (actor: string, as: string, path = "") => {
    const answer = await request.post(`${api}/auth/${actor}/emailpass${path}`, {
      data: { email: as, password },
    });
    return `Bearer ${(await answer.json()).token}`;
  };
  const created = await request.post(`${api}/vendor/sellers`, {
    headers: { authorization: await signIn("member", email, "/register") },
    data: {
      name: `Files ${id}`,
      email,
      member_email: email,
      currency_code: "ils",
    },
  });
  const shop = (await created.json()).seller.id;
  await request.post(`${api}/admin/sellers/${shop}/approve`, {
    headers: { authorization: await signIn("user", admin) },
    data: {},
  });
  const upload = async (name: string, mimeType: string) => {
    const answer = await request.post(`${api}/vendor/uploads`, {
      headers: {
        authorization: await signIn("member", email),
        "x-seller-id": shop,
      },
      multipart: { files: { name, mimeType, buffer: Buffer.from("<b>hi") } },
    });
    // The backend refuses some files itself.
    if (!answer.ok()) return answer;
    return request.get((await answer.json()).files[0].url);
  };
  expect((await upload("page.html", "image/jpeg")).status()).toBe(400);
  expect((await upload("drawing.svg", "image/svg+xml")).ok()).toBe(false);
  expect((await upload("papers.pdf", "application/pdf")).ok()).toBe(false);
  const photo = await upload("photo.jpg", "image/jpeg");
  expect(photo.status()).toBe(200);
  expect(photo.headers()["content-security-policy"]).toContain("sandbox");
});

test("someone who keeps guessing a password has to wait", async ({ page }) => {
  await page.goto("/sign-in");
  const button = page.getByRole("button", { name: "Sign in to buy" });
  for (let i = 0; i < 11; i++) {
    await fill(page, {
      Email: `guess-${id}@example.com`,
      Password: `wrong-${i}`,
    });
    const answer = page.waitForResponse((r) => r.request().method() === "POST");
    await button.click();
    await answer;
    await expect(button).toBeEnabled();
  }
  await expect(page.getByText(/Wait 15 minutes, then try/)).toBeVisible();
});

test("one email is a customer or a vendor, never both", async ({ page }) => {
  const customer = `one-${id}@example.com`;
  const vendor = `two-${id}@example.com`;
  const signOut = () => page.context().clearCookies();
  await join(page, "buy", customer);
  await signOut();
  await join(page, "sell", vendor);
  await signOut();

  const register = async (
    as: string,
    email: string,
    button: string,
    answer: RegExp,
  ) => {
    await page.goto(`/join?as=${as}`);
    await fill(page, { Name: "Sam", Email: email, Password: password });
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByText(answer)).toBeVisible();
  };
  await register(
    "vendor",
    customer.toUpperCase(),
    "Create vendor account",
    /belongs to a customer/,
  );
  await register(
    "customer",
    vendor,
    "Create customer account",
    /belongs to a shop/,
  );

  await page.goto("/sign-in?as=vendor");
  await fill(page, { Email: customer, Password: password });
  await page.getByRole("button", { name: /^Sign in to/ }).click();
  await expect(page.getByText(/belongs to a customer/)).toBeVisible();
  await page.goto("/sign-in");
  await fill(page, { Email: vendor, Password: password });
  await page.getByRole("button", { name: /^Sign in to/ }).click();
  await expect(page.getByText(/belongs to a shop/)).toBeVisible();
});

test("two shops can't share a name, also not in capitals", async ({ page }) => {
  await join(page, "sell", `named-${id}@example.com`);
  await fill(page, {
    "Name on the sign": "CLAY & grain",
    "Tell us what you will sell": "Bowls I throw at home",
  });
  await page.getByLabel("Kitchen", { exact: true }).check({ force: true });
  await page.getByRole("button", { name: "Send for approval" }).click();
  await expect(page.getByText("Another shop has that name.")).toBeVisible();
});

test("a vendor looks around the market but has no bag", async ({ page }) => {
  await join(page, "sell", `seller-${id}@example.com`);
  for (const path of [
    "/",
    "/browse",
    "/shops/clay-grain",
    "/products/desk-lamp",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("status", { name: "Bag" })).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: /to bag|^Buy it now|^Add for|^Follow/,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "Ask the shop something" }),
    ).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Your bag" })).toHaveCount(0);
  }
  await expect(page.getByText("Only customers can buy.")).toBeVisible();
  for (const path of ["/bag", "/bag/pay"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/vendor$/);
  }
});

test("an address that can't be read gets the 404 page", async ({ request }) => {
  const answer = await request.get("/shops/%E0%A4%A");
  expect(answer.status()).toBe(404);
  expect(await answer.text()).toContain("Nobody has a stall here");
});
