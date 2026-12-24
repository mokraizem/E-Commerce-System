import { expect, test } from "@playwright/test";

test("the page scrolls smoothly, and at once with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/lenis/);
  await page.mouse.move(640, 300);

  /** Scroll positions in the frames after one turn of the wheel. */
  async function wheel() {
    const steps = page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          const seen: number[] = [];
          const start = performance.now();
          (function look() {
            if (seen.at(-1) !== scrollY) seen.push(scrollY);
            if (performance.now() - start > 2500) done(seen);
            else requestAnimationFrame(look);
          })();
        }),
    );
    await page.mouse.wheel(0, 300);
    return steps;
  }

  const smooth = await wheel();
  expect(smooth.at(-1)).toBe(300);
  expect(smooth.length).toBeGreaterThan(5);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const direct = await wheel();
  expect(direct.at(-1)).toBe(600);
  expect(direct.length).toBeLessThan(5);
});

test("the total counts up and ends on the right amount", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add Glazed mug to bag" }).click();
  await page.getByRole("button", { name: "Add Desk lamp to bag" }).click();
  await expect(page.getByText("Total $163")).toBeVisible();
});

test("products glide to their new places", async ({ page }) => {
  await page.goto("/");
  const lamp = page.getByRole("article").filter({ hasText: "Desk lamp" });
  const chip = page.getByRole("button", { name: "Desk Dept" });
  // The plugin loads after the page, so try until one filter change glides.
  await expect(async () => {
    await page.getByRole("button", { name: "Every shop" }).click();
    await expect(lamp).toHaveCSS("transform", "none");
    await chip.click();
    await expect(lamp).not.toHaveCSS("transform", "none", { timeout: 200 });
  }).toPass();
  await expect(lamp).toHaveCSS("transform", "none");
});
