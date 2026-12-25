import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { before, test } from "node:test";

// Proves what an admin can do in the office. Every run makes its own shop, product and customer.
const API = process.env.API_URL ?? "http://localhost:9000";
const run = `office-${Date.now().toString(36)}`;
const password = "test-only-password";
const email = (who) => `${who}-${run}@example.com`;

async function call(method, path, headers = {}, body) {
  const res = await fetch(API + path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function ok(...args) {
  const { status, data } = await call(...args);
  assert.ok(status < 300, `${args[0]} ${args[1]}: ${status} ${JSON.stringify(data)}`);
  return data;
}
const signIn = async (actor, who, action = "") => {
  const { token } = await ok("POST", `/auth/${actor}/emailpass${action}`, {}, { email: email(who), password });
  return { authorization: `Bearer ${token}` };
};

let admin;
let vendor;
let customer;
let store;
let product;
let offer;
let shop;

const log = async (id) => (await ok("GET", `/admin/actions?subject_id=${id}`, admin)).actions;
const onSale = async () =>
  (await ok("GET", `/storefront/products?shop=${shop.id}`)).products.map((p) => p.id);

before(async () => {
  execFileSync("npx", ["medusa", "user", "-e", email("admin"), "-p", password], { stdio: "pipe" });
  admin = await signIn("user", "admin");
  store = { "x-publishable-api-key": (await ok("GET", "/storefront")).publishable_key };

  // A shop can only use a currency that the market sells in.
  const { regions } = await ok("GET", "/admin/regions?fields=*countries", admin);
  const region =
    regions.find((r) => r.countries.some((c) => c.iso_2 === "ps")) ??
    (
      await ok("POST", "/admin/regions", admin, {
        name: "Test region",
        currency_code: "ils",
        countries: ["ps"],
        payment_providers: ["pp_system_default"],
      })
    ).region;
  const { stores } = await ok("GET", "/admin/stores", admin);
  await ok("POST", `/admin/stores/${stores[0].id}`, admin, { default_region_id: region.id });

  const fresh = await signIn("member", "vendor", "/register");
  ({ seller: shop } = await ok("POST", "/vendor/sellers", fresh, {
    name: run,
    email: email("vendor"),
    member_email: email("vendor"),
    currency_code: "ils",
  }));
  await ok("POST", `/admin/sellers/${shop.id}/approve`, admin, {});
  vendor = { ...(await signIn("member", "vendor")), "x-seller-id": shop.id };

  const { shipping_profile } = await ok("POST", "/admin/shipping-profiles", admin, { name: run, type: "default" });
  const { stock_location } = await ok("POST", "/vendor/stock-locations", vendor, { name: run });
  ({ product } = await ok("POST", "/vendor/products", vendor, {
    status: "published",
    title: `Teapot ${run}`,
    variants: [{ title: "One size", sku: run }],
  }));
  ({ offer } = await ok("POST", "/vendor/offers", vendor, {
    sku: run,
    variant_id: product.variants[0].id,
    shipping_profile_id: shipping_profile.id,
    inventory_items: [
      { title: run, required_quantity: 1, stock_levels: [{ location_id: stock_location.id, stocked_quantity: 5 }] },
    ],
    prices: [{ amount: 40, currency_code: "ils" }],
  }));

  await ok("POST", "/store/customers", { ...store, ...(await signIn("customer", "buyer", "/register")) }, { email: email("buyer") });
  customer = { ...store, ...(await signIn("customer", "buyer")) };
});

test("a paused shop disappears and is locked until it is opened again", async () => {
  assert.deepEqual(await onSale(), [offer.id]);
  await ok("POST", `/admin/sellers/${shop.id}/suspend`, admin, { reason: "Late parcels" });
  assert.deepEqual(await onSale(), []);
  assert.equal((await call("GET", "/vendor/products", vendor)).status, 403);
  await ok("POST", `/admin/sellers/${shop.id}/unsuspend`, admin, {});
  assert.deepEqual(await onSale(), [offer.id]);

  const [opened, paused] = await log(shop.id);
  assert.equal(opened.action, "sellers.unsuspend");
  assert.deepEqual(
    [paused.action, paused.subject, paused.detail, paused.admin],
    ["sellers.suspend", run, "Late parcels", email("admin")],
  );
});

test("a hidden product stays hidden until the admin shows it", async () => {
  const hide = `/admin/products/${product.id}/hide`;
  assert.equal((await call("POST", hide, admin, { reason: " " })).status, 400);
  await ok("POST", hide, admin, { reason: "Not allowed here" });
  assert.deepEqual(await onSale(), []);
  // Every way to change a product ends in the same step, so this stands for a shop's own routes too.
  const publish = await call("POST", `/admin/products/${product.id}`, admin, { status: "published" });
  assert.equal(publish.data.message, "An admin hid this product: Not allowed here");
  await ok("POST", `/vendor/products/${product.id}`, vendor, { description: "Still theirs to describe" });
  assert.deepEqual(await onSale(), []);

  await ok("POST", `/admin/products/${product.id}/show`, admin, {});
  assert.deepEqual(await onSale(), [offer.id]);
});

test("the product list can be narrowed down to one shop", async () => {
  const list = async (query) =>
    (await ok("GET", `/admin/products?fields=id&${query}`, admin)).products.map((p) => p.id);
  assert.deepEqual(await list(`seller_id=${shop.id}`), [product.id]);
  assert.deepEqual(await list(`seller_id=${shop.id}&id[]=${product.id}`), [product.id]);
  assert.deepEqual(await list(`seller_id=${shop.id}&id[]=prod_other`), []);
  assert.deepEqual(await list("seller_id=sel_without_products"), []);
});

test("an admin changes a price", async () => {
  const path = `/admin/offers/${offer.id}/price`;
  for (const price of [0, -5, "12"]) assert.equal((await call("POST", path, admin, { price })).status, 400);
  await ok("POST", path, admin, { price: 32.5 });
  const { products } = await ok("GET", `/storefront/products?shop=${shop.id}`);
  assert.equal(products[0].price, 32.5);
  const [line] = await log(offer.id);
  assert.deepEqual([line.subject, line.detail], [product.title, "₪32.50"]);
});

test("a blocked customer is shut out at once and can come back", async () => {
  const { customer: me } = await ok("GET", "/store/customers/me", customer);
  await ok("POST", `/admin/customers/${me.id}/block`, admin, { reason: "Stolen card." });
  const refused = await call("GET", "/store/customers/me", customer);
  assert.deepEqual([refused.status, refused.data.message], [403, "This account is blocked. Stolen card."]);
  assert.equal((await call("POST", "/store/carts", customer, {})).status, 403);
  assert.equal((await call("POST", "/storefront/questions", customer, { shop: shop.id, text: "Hello" })).status, 403);
  // Signing in again doesn't help, and looking around without an account still works.
  const again = { ...store, ...(await signIn("customer", "buyer")) };
  assert.equal((await call("GET", "/store/customers/me", again)).status, 403);
  await ok("GET", "/store/sellers", store);

  await ok("POST", `/admin/customers/${me.id}/unblock`, admin, {});
  await ok("GET", "/store/customers/me", customer);
});

test("only admins reach the office, and what is refused isn't logged", async () => {
  const doors = [
    ["GET", "/admin/actions"],
    ["GET", "/admin/holds"],
    ["POST", `/admin/products/${product.id}/hide`],
    ["POST", `/admin/offers/${offer.id}/price`],
    ["POST", `/admin/customers/x/block`],
  ];
  const before = (await ok("GET", "/admin/actions", admin)).count;
  for (const [method, path] of doors) {
    for (const who of [{}, vendor, customer]) {
      const body = method === "POST" ? { reason: "x", price: 1 } : undefined;
      assert.equal((await call(method, path, who, body)).status, 401, path);
    }
  }
  assert.equal((await call("POST", `/admin/customers/x/block`, admin, { reason: "x" })).status, 404);
  assert.equal((await ok("GET", "/admin/actions", admin)).count, before);
});

test("the market starts at 10% commission", async () => {
  const { commission_rates } = await ok("GET", "/admin/commission-rates?is_default=true", admin);
  assert.equal(commission_rates[0].is_default, true);
  assert.equal(commission_rates[0].value, 10);

  const { product_category } = await ok("POST", "/admin/product-categories", admin, { name: run, is_active: true });
  const { commission_rate } = await ok("POST", "/admin/commission-rates", admin, {
    name: run,
    code: run,
    type: "percentage",
    value: 15,
    rules: [{ reference: "product_category", reference_id: product_category.id }],
  });
  const { commission } = await ok("GET", "/storefront");
  assert.deepEqual([commission.usual, commission.categories[product_category.id]], [10, 15]);
  await ok("DELETE", `/admin/commission-rates/${commission_rate.id}`, admin);
  await ok("DELETE", `/admin/product-categories/${product_category.id}`, admin);
});

test("a deleted product is gone everywhere, and the log still has its name", async () => {
  await ok("DELETE", `/admin/products/${product.id}`, admin);
  assert.deepEqual(await onSale(), []);
  const { offers } = await ok("GET", "/vendor/offers", vendor);
  assert.deepEqual(offers, []);
  const [line] = await log(product.id);
  assert.deepEqual([line.action, line.subject], ["products.delete", product.title]);
});
