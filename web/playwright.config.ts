import { defineConfig } from "@playwright/test";

const lateTests = [
  "aftercare.spec.ts",
  "goods.spec.ts",
  "office.spec.ts",
  "orders.spec.ts",
  "my-shop.spec.ts",
];
// These change how the whole market works for a moment.
const lastTests = ["cash.spec.ts", "office-orders.spec.ts"];

export default defineConfig({
  testDir: "./tests",
  reporter: "list",
  // Without a graphics card, drawing the 3D street keeps the browser busy for seconds.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: "http://localhost:3000" },
  projects: [
    { name: "site", testIgnore: [...lateTests, ...lastTests] },
    // These open new shops, which take places on the home page, or pause shops and hide products.
    // So they run after the tests that look there.
    { name: "changes", testMatch: lateTests, dependencies: ["site"] },
    { name: "market", testMatch: lastTests, dependencies: ["changes"] },
  ],
});
