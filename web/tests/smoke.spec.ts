import { expect, test } from "@playwright/test";

test("the app starts, is styled and reacts to a click", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Market" })).toBeVisible();

  const button = page.getByRole("button", { name: "Clicked" });
  await expect(button).toHaveCSS("background-color", "rgb(21, 24, 26)");
  await button.click();
  await expect(button).toHaveText("Clicked 1 time");
  expect(errors).toEqual([]);
});
