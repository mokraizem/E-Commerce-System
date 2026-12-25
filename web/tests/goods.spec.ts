import { expect, type Locator, type Page, test } from "@playwright/test";
import { box } from "./box";
import { api, enter, type OwnShop, openShop, sell } from "./own-shop";

// What a vendor does with their own products, and what customers then see.
let id: string;
let shop: OwnShop;
let errors: string[];

test.beforeEach(async ({ page, request, baseURL }) => {
  id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  const email = `goods-${id}@example.com`;
  shop = await openShop(request, email, `Shop ${id}`);
  await enter(page, shop, baseURL);
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

/** A photo in one colour, drawn by the browser. With `cutout` it stands in the middle of nothing. */
async function photo(page: Page, colour: string, cutout = false) {
  const data = await page.evaluate(
    ([colour, cutout]) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 400;
      const pen = canvas.getContext("2d");
      if (!pen) return "";
      pen.fillStyle = String(colour);
      if (cutout) pen.fillRect(150, 100, 100, 200);
      else pen.fillRect(0, 0, 400, 400);
      return canvas.toDataURL("image/png").split(",")[1] ?? "";
    },
    [colour, cutout] as const,
  );
  return {
    name: `${colour}.png`,
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  };
}

const choose = (page: Page) => page.locator("input[type=file]").first();
const choose3D = (page: Page) => page.locator("input[accept*='.glb']");
const label = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });
const row = (page: Page, name: string) =>
  page
    .getByRole("list", { name: "Your products" })
    .getByRole("listitem")
    .filter({ hasText: name });

/** Puts products in the shop without the form. */
async function stock(page: Page, names: string[]) {
  await sell(
    page.request,
    shop,
    names.map((name) => `${name} ${id}`),
  );
  await page.goto("/vendor/products");
}

/** The address of the shop's only product. */
async function handleOf(page: Page) {
  const answer = await page.request.get(`${api}/vendor/goods`, {
    headers: {
      authorization: `Bearer ${shop.token}`,
      "x-seller-id": shop.id,
    },
  });
  return (await answer.json()).goods[0].handle as string;
}

const namesOf = async (list: Locator) =>
  (await list.getByRole("link").allInnerTexts()).map((t) => t.split(" ")[0]);

/** Waits until a change in the list is saved. */
const saved = (page: Page) =>
  page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().endsWith("/products"),
  );

test("a vendor adds the first product, and a customer finds it", async ({
  page,
}) => {
  await page.goto("/vendor");
  await page.getByRole("link", { name: "Your products" }).click();
  await expect(heading(page, "Nothing on your counter yet")).toBeVisible();
  await page.getByRole("link", { name: "Add your first product" }).click();
  await expect(heading(page, "New product")).toBeVisible();

  const alert = page.locator("form [role=alert]");
  const sell = page.getByRole("button", { name: "Put it on sale" });
  await sell.click();
  await expect(alert).toHaveText("Add at least one photo.");
  await choose(page).setInputFiles({
    name: "papers.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("x"),
  });
  await expect(alert).toHaveText("Use a JPG, PNG, WebP or AVIF photo.");
  await choose(page).setInputFiles([
    await photo(page, "teal"),
    await photo(page, "tomato"),
  ]);
  await expect(page.getByRole("button", { name: /^Photo \d/ })).toHaveCount(2);

  const name = `Bowl ${id}`;
  await sell.click();
  await expect(alert).toHaveText("Say what it is.");
  await label(page, "What is it?").fill(name);
  await sell.click();
  await expect(alert).toHaveText("Set a price first.");
  await label(page, "Price").fill("24,50");
  await expect(
    page.getByText("You keep ₪22.05 of each one. We take ₪2.45."),
  ).toBeVisible();
  await label(page, "How many do you have?").fill("0");
  await sell.click();
  await expect(alert).toHaveText(/You have none in stock/);
  await page.getByRole("button", { name: "One more in stock" }).click();
  await sell.click();
  await expect(alert).toHaveText("Pick where people should find it.");
  await page.getByRole("button", { name: "Kitchen" }).click();
  await sell.click();
  await expect(alert).toHaveText("Say what delivery costs. It can be 0.");
  await label(page, "Costs, in ₪").fill("6");
  await label(page, "Days to pack").fill("2");
  await label(page, "Days to arrive").fill("4");
  await sell.click();
  await expect(heading(page, "It is on your counter")).toBeVisible();

  // The second product doesn't ask about delivery again.
  await page.getByRole("button", { name: "Add another" }).click();
  await expect(label(page, "What is it?")).toHaveValue("");
  await expect(label(page, "Costs, in ₪")).toHaveCount(0);

  await page.context().clearCookies();
  await page.goto(`/shops/${shop.handle}`);
  await page
    .getByRole("list", { name: /Counter/ })
    .getByRole("link", { name })
    .click();
  await expect(heading(page, name)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /₪30\.50 delivered/ }),
  ).toBeVisible();
});

test("a vendor writes a caption, and customers read it under the name", async ({
  page,
}) => {
  const caption = `Holds one stem ${id}`;
  await stock(page, ["Vase"]);
  await page.getByRole("link", { name: "Vase" }).click();
  await label(page, "Caption").fill(caption);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(row(page, "Vase")).toContainText(caption);

  await page.goto(`/browse?shop=${shop.handle}`);
  await expect(page.getByText(caption)).toBeVisible();
  await page.getByRole("link", { name: `Vase ${id}` }).click();
  await expect(heading(page, `Vase ${id}`)).toBeVisible();
  await expect(page.getByText(caption)).toBeVisible();
});

test("the first photo can be changed, and one without a background keeps its true size", async ({
  page,
}) => {
  await stock(page, ["Vase"]);
  await page.getByRole("link", { name: "Vase" }).click();
  await choose(page).setInputFiles(await photo(page, "navy", true));
  await expect(page.getByRole("button", { name: /^Photo 2/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Put it first" }).click();
  await label(page, "Width in cm").fill("12");
  await label(page, "Height in cm").fill("24");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(heading(page, "1 thing on sale")).toBeVisible();

  const answer = await page.request.get(`${api}/vendor/goods`, {
    headers: {
      authorization: `Bearer ${shop.token}`,
      "x-seller-id": shop.id,
    },
  });
  const [goods] = (await answer.json()).goods;
  expect(goods).toMatchObject({ cutout: true, width: 12, height: 24 });
  expect(goods.photos).toHaveLength(2);
  // The empty edge is gone, so the picture has the shape of the thing itself.
  const size = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image.naturalWidth / image.naturalHeight;
  }, new URL(goods.photos[0]).pathname);
  expect(size).toBeCloseTo(0.5, 1);
});

test("a vendor adds a 3D file, and customers can turn the product", async ({
  page,
}) => {
  await stock(page, ["Crate"]);
  await page.getByRole("link", { name: "Crate" }).click();
  const photos = page.getByRole("region", { name: "Photos and 3D file" });
  const alert = photos.getByRole("alert");
  const thumb = photos.getByRole("button", { name: "3D file", exact: true });

  // What can't be used says why, and nothing is added.
  await choose3D(page).setInputFiles({ ...box(), name: "crate.obj" });
  await expect(alert).toHaveText("Use a 3D file that ends in .glb.");
  await choose3D(page).setInputFiles(box({ image: "wood.png" }));
  await expect(alert).toHaveText(/^This file needs pictures/);
  await expect(thumb).toHaveCount(0);

  await choose3D(page).setInputFiles(box());
  await expect(thumb).toHaveAttribute("aria-pressed", "true");
  await expect(alert).toHaveCount(0);
  await expect(
    photos.getByText("Drag to turn it, as customers will"),
  ).toBeVisible();
  await photos.getByRole("button", { name: /^Photo 1/ }).click();
  await expect(thumb).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(heading(page, "1 thing on sale")).toBeVisible();

  const look = page.getByRole("region", { name: "3D view" });
  const product = `/products/${await handleOf(page)}`;
  await page.goto(product);
  await expect(look).toBeAttached();
  await look.scrollIntoViewIfNeeded();
  await expect(look.getByRole("img", { name: /in 3D$/ })).toBeVisible();

  await page.goto("/vendor/products");
  await page.getByRole("link", { name: "Crate" }).click();
  await thumb.click();
  await photos.getByRole("button", { name: "Remove the 3D file" }).click();
  await expect(thumb).toHaveCount(0);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(heading(page, "1 thing on sale")).toBeVisible();
  await page.goto(product);
  await expect(heading(page, "Crate")).toBeVisible();
  await expect(look).toHaveCount(0);
});

test("a 3D file is not blamed for what the browser can't do", async ({
  page,
}) => {
  // The browser loses its own copy, so the uploaded one is shown.
  await page.addInitScript(() => {
    URL.createObjectURL = () => `blob:${location.origin}/gone`;
  });
  await page.goto("/vendor/products/new");
  const photos = page.getByRole("region", { name: "Photos and 3D file" });
  const thumb = photos.getByRole("button", { name: "3D file", exact: true });
  await choose(page).setInputFiles(box());
  await expect(
    photos.getByText("Drag to turn it, as customers will"),
  ).toBeVisible();

  // Without 3D on this device, the file still stays.
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.reload();
  await choose(page).setInputFiles(box());
  await expect(
    photos.getByText("This device can’t show 3D.", { exact: false }),
  ).toBeVisible();
  await expect(thumb).toBeVisible();
  await expect(photos.getByRole("alert")).toHaveCount(0);
});

test("price, stock and hiding change in the list and stay", async ({
  page,
}) => {
  await stock(page, ["Cup"]);
  const cup = row(page, "Cup");
  let done = saved(page);
  await cup.getByLabel(/^Price of/).fill("31.5");
  await page.keyboard.press("Enter");
  await done;

  done = saved(page);
  const fewer = cup.getByRole("button", { name: /^One fewer/ });
  for (let i = 0; i < 3; i++) await fewer.click();
  await expect(page.getByText(/^Running low: Cup/)).toBeVisible();
  await done;

  done = saved(page);
  await cup.getByRole("button", { name: /On sale$/ }).click();
  await expect(cup.getByRole("button", { name: /Hidden$/ })).toBeVisible();
  await done;

  await page.reload();
  await expect(cup.getByLabel(/^Price of/)).toHaveValue("31.5");
  await expect(cup.getByLabel(/in stock$/)).toHaveValue("2");
  await expect(heading(page, "0 things on sale")).toBeVisible();
  await page.goto(`/shops/${shop.handle}`);
  await expect(page.getByText("Nothing is on sale yet.")).toBeVisible();
});

test("products are put in order by dragging and with the arrow keys", async ({
  page,
}) => {
  await stock(page, ["One", "Two", "Three"]);
  const list = page.getByRole("list", { name: "Your products" });
  await expect.poll(() => namesOf(list)).toEqual(["One", "Two", "Three"]);

  let done = saved(page);
  const from = await row(page, "One").boundingBox();
  const to = await row(page, "Three").boundingBox();
  if (!from || !to) throw new Error("The rows are not there.");
  await page.mouse.move(from.x + 300, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 300, to.y + to.height - 8, { steps: 25 });
  await page.mouse.up();
  await done;
  await expect.poll(() => namesOf(list)).toEqual(["Two", "Three", "One"]);
  // Letting go must not open the product.
  await expect(page).toHaveURL(/\/vendor\/products$/);

  done = saved(page);
  await row(page, "One").getByRole("button", { name: /^Move/ }).focus();
  await page.keyboard.press("ArrowUp");
  await done;
  await page.reload();
  await expect.poll(() => namesOf(list)).toEqual(["Two", "One", "Three"]);
});

test("a deleted product can be brought back, from the list and from its page", async ({
  page,
}) => {
  await stock(page, ["Plate", "Jug"]);
  await row(page, "Plate")
    .getByRole("button", { name: /^Delete/ })
    .click();
  await expect(row(page, "Plate")).toHaveCount(0);
  await page.getByRole("button", { name: "Bring it back" }).click();
  await expect(row(page, "Plate")).toBeVisible();

  await page.getByRole("link", { name: "Jug" }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByText(/^Jug .* is deleted\.$/)).toBeVisible();
  await page.getByRole("button", { name: "Bring it back" }).click();
  await expect(row(page, "Jug")).toBeVisible();
  await page.reload();
  await expect(row(page, "Jug")).toBeVisible();
  await expect(row(page, "Plate")).toBeVisible();
});

test("delivery can be changed under the list", async ({ page }) => {
  await stock(page, ["Tray"]);
  const delivery = page.getByRole("region", {
    name: "Delivery from your shop",
  });
  await delivery.getByRole("button", { name: "Change" }).click();
  await delivery.getByLabel("Costs, in ₪").fill("0");
  await delivery.getByRole("button", { name: "Save delivery" }).click();
  await expect(delivery.getByText(/^Delivery is free\./)).toBeVisible();
});

test("only the vendor of an open shop gets in", async ({ page }) => {
  await page.goto("/vendor/products/offer_of_someone_else");
  await expect(heading(page, "Change this product")).toHaveCount(0);
  await page.context().clearCookies();
  for (const path of ["", "/new"]) {
    await page.goto(`/vendor/products${path}`);
    await expect(page).toHaveURL(/\/join\?as=vendor/);
  }
  const photo = await page.request.post("/vendor/products/photos", {
    headers: { "content-type": "image/png" },
    data: Buffer.from("x"),
  });
  expect(photo.status()).toBe(401);
  const model = await page.request.post("/vendor/products/model", {
    data: box().buffer,
  });
  expect(model.status()).toBe(401);
});

test("everything fits on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await stock(page, ["Lantern"]);
  const link = page.getByRole("link", { name: "Lantern" });
  for (const open of [
    () => expect(link).toBeVisible(),
    async () => {
      await link.click();
      await expect(heading(page, "Change this product")).toBeVisible();
    },
  ]) {
    await open();
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
  }
});
