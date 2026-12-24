import { expect, type Page, test } from "@playwright/test";

const password = "test-only-password";
const admin = "office@example.com";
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
  await page.waitForURL(role === "sell" ? "**/vendor" : "**/account");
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
  await page.getByRole("button", { name: "Add Glazed mug to bag" }).click();
  await page.getByRole("button", { name: "Check out" }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in to pay" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByAltText("Glazed mug")).toBeVisible();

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
  await expect(page.getByText("You are signed in and can pay.")).toBeVisible();
});

test("the window closes by dragging it down", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Account" }).click();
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Hello, Sam",
  );
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);

  await page.goto("/sign-in");
  await fill(page, { Email: email, Password: "wrong-password" });
  await page.getByRole("button", { name: "Sign in to buy" }).click();
  await expect(page.getByText("The email or password is wrong.")).toBeVisible();
  await fill(page, { Password: password });
  await page.getByRole("button", { name: "Sign in to buy" }).click();
  await page.waitForURL("**/account");
});

test("a vendor sends a shop, changes it, and an admin opens it", async ({
  page,
  browser,
}) => {
  await join(page, "sell", `vendor-${id}@example.com`);
  const name = `Kiln ${id}`.slice(0, 18);
  await sendShop(page, name.slice(0, -1));
  await page.getByRole("button", { name: "Change something" }).click();
  await sendShop(page, name);

  const office = await (await browser.newContext()).newPage();
  await office.goto("/office");
  await fill(office, { Email: admin, Password: password });
  await office.getByRole("button", { name: "Sign in", exact: true }).click();
  const application = office.getByRole("article", { name });
  // Other tests may have left older applications in front of this one.
  await expect(async () => {
    const first = office.getByRole("article");
    await expect(first).toBeVisible();
    if ((await first.getAttribute("aria-label")) !== name) {
      await office.getByRole("button", { name: "Approve" }).click();
    }
    await expect(application).toBeVisible({ timeout: 1000 });
  }).toPass();
  await office
    .getByTitle("Drag onto Approve")
    .dragTo(office.getByRole("button", { name: "Approve" }));
  await expect(office.getByText(`${name} is open.`)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "You are in",
  );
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
