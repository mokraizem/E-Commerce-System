import { expect, type Page, test } from "@playwright/test";

const password = "test-only-password";
// From backend/sample/shops.json.
const vendorPassword = "vendorvendor12";

async function signIn(page: Page, path: string, email: string, word: string) {
  await page.goto(path);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(word);
  await page.getByRole("button", { name: /^Sign in/ }).click();
}

const menu = (page: Page) => page.getByRole("button", { name: /^Menu of/ });
const pages = (page: Page) =>
  page.getByRole("navigation", { name: "Your pages" });

/** Presses every link in the menu, and each one has to stay on the page it names. */
async function followAll(page: Page) {
  await menu(page).click();
  const links = pages(page).getByRole("link");
  await expect(links.first()).toBeVisible();
  const names = await links.allTextContents();
  await page.keyboard.press("Escape");
  for (const name of names) {
    await menu(page).click();
    const link = pages(page).getByRole("link", { name, exact: true });
    const href = (await link.getAttribute("href")) ?? "";
    await link.click();
    await expect(pages(page)).toHaveCount(0);
    await expect(page).toHaveURL(new URL(href, "http://localhost:3000").href);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  return names;
}

test("a visitor has no menu", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Sign in" }).first(),
  ).toBeVisible();
  await expect(menu(page)).toHaveCount(0);
});

test("a customer's menu opens with keys and leads to their pages", async ({
  page,
}) => {
  await page.goto("/join");
  await page.getByLabel("Name", { exact: true }).fill("Sam");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`menu-${Date.now()}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create customer account" }).click();
  await page.waitForURL("/");
  await page.goto("/account");
  await expect(page.getByText("Nothing ordered yet.")).toBeVisible();

  await menu(page).focus();
  await page.keyboard.press("ArrowDown");
  await expect(pages(page)).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(
    pages(page).getByRole("link", { name: "My account" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(pages(page)).toHaveCount(0);
  await expect(menu(page)).toBeFocused();
  await menu(page).click();
  await page.mouse.click(900, 600);
  await expect(pages(page)).toHaveCount(0);

  const names = await followAll(page);
  expect(names).toContain("My orders");
  expect(names.join()).not.toMatch(/shop|Commission/);
});

test("a vendor's menu leads to every page of the shop", async ({ page }) => {
  await signIn(page, "/sign-in?as=vendor", "vendor@vendor.com", vendorPassword);
  await page.waitForURL("**/vendor");
  const names = await followAll(page);
  expect(names).toEqual(
    expect.arrayContaining(["Orders", "Products", "Payments", "Add a product"]),
  );
  expect(names).not.toContain("Commission");
});

test("an admin's menu leads to the parts of the office and signs out", async ({
  page,
}) => {
  await signIn(page, "/office", "office@example.com", password);
  await expect(menu(page)).toBeVisible();
  expect(await followAll(page)).toContain("Commission");
  await menu(page).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(menu(page)).toHaveCount(0);
  await page.goto("/office");
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
});

test("the menu fits on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await signIn(page, "/sign-in?as=vendor", "vendor@vendor.com", vendorPassword);
  await page.waitForURL("**/vendor");
  for (const path of ["/vendor", "/vendor/products"]) {
    await page.goto(path);
    await menu(page).click();
    const box = await pages(page).boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
    await page
      .getByRole("button", { name: "Sign out" })
      .scrollIntoViewIfNeeded();
    await expect(
      page.getByRole("button", { name: "Sign out" }),
    ).toBeInViewport();
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(wide).toBeLessThanOrEqual(0);
  }
});

test("saved details don't turn a field blue", async ({ page }) => {
  await page.goto("/sign-in");
  const field = page.getByLabel("Email", { exact: true });
  await field.fill("sam@example.com");
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  const { nodeId } = await session.send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector: 'input[name="email"]',
  });
  await session.send("CSS.forcePseudoState", {
    nodeId,
    forcedPseudoClasses: ["autofill"],
  });
  await expect(field).toHaveCSS("background-clip", "text");
});
