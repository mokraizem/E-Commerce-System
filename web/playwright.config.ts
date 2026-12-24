import { defineConfig } from "@playwright/test";

const lateTests = ["goods.spec.ts", "office.spec.ts", "orders.spec.ts"];

export default defineConfig({
  testDir: "./tests",
  reporter: "list",
  // Without a graphics card, drawing the 3D street keeps the browser busy for seconds.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: "http://localhost:3000" },
  projects: [
    { name: "site", testIgnore: lateTests },
    // These open new shops, which take places on the home page, or pause shops and hide products.
    // So they run after the tests that look there.
    { name: "changes", testMatch: lateTests, dependencies: ["site"] },
  ],
});
