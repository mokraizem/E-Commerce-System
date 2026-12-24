import { expect, type Page, test } from "@playwright/test";

const LIGHT = "rgb(255, 255, 255)";
const DARK = "rgb(18, 40, 45)";
const background = (page: Page, color: string) =>
  expect(page.locator("body")).toHaveCSS("background-color", color);

test("the theme follows the system until the visitor picks one", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await background(page, DARK);
  const button = page.getByRole("button", { name: "Dark theme" });
  await expect(button).toHaveAttribute("aria-pressed", "true");

  await button.click();
  await background(page, LIGHT);
  await page.reload();
  await background(page, LIGHT);

  await button.click();
  await page.emulateMedia({ colorScheme: "light" });
  await background(page, LIGHT);
});

test("a saved theme is there on the first paint", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.route("**/*.js*", (route) => route.abort());
  await page.goto("/");
  await background(page, DARK);
});

test("text on yellow stays dark in the dark theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/sign-in");
  await expect(
    page.getByRole("button", { name: "I am here to buy" }),
  ).toHaveCSS("color", "rgb(21, 24, 26)");
});
