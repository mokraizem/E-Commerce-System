import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";

// Proves what an admin can do with orders, payments, a shop from the inside, customers and other admins.
const API = process.env.API_URL ?? "http://localhost:9000";
const MAIL = process.env.MAIL_API_URL ?? "http://mail:8025";
const run = `desk${Date.now().toString(36)}`;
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
async function refused(message, ...args) {
  const { status, data } = await call(...args);
  assert.ok(status >= 400, `${args[1]} was allowed`);
  assert.match(data.message ?? "", message);
}
const bearer = (token) => ({ authorization: `Bearer ${token}` });
const signIn = async (actor, who, action = "") =>
  bearer((await ok("POST", `/auth/${actor}/emailpass${action}`, {}, { email: email(who), password })).token);

let admin;
let store;
let shop;
let vendor;
let buyer;
let mug;
let bowl;

let photo;
async function upload() {
  const pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const form = new FormData();
  form.append("files", new Blob([Buffer.from(pixel, "base64")], { type: "image/png" }), "photo.png");
  const sent = await fetch(`${API}/admin/uploads`, { method: "POST", headers: admin, body: form });
  return (await sent.json()).files[0].url;
}
const inShop = (path) => `/admin/shops/${shop.id}/${path}`;
const thing = (name, price, stock) => ({
  name: `${name} ${run}`,
  about: "Made for a test.",
  price,
  stock,
  photos: [photo],
  width: null,
  height: null,
  cutout: false,
  hidden: false,
});
const address = { name: "Sam de Vries", street: "1 Test Street", city: "Test", postcode: "10001", country: "ps" };
const purchase = (goods, count, total) => ({
  key: randomUUID(),
  items: [{ offer: goods.id, count }],
  total,
  address,
  method: "card",
});
const checkout = (body) => call("POST", "/storefront/checkout", buyer, body);

const find = async (query) => (await ok("GET", `/admin/parcels?${new URLSearchParams(query)}`, admin)).orders;
/** Buys, and waits until the shop has its part of the money. */
async function buy(goods, count, total) {
  const { status, data } = await checkout(purchase(goods, count, total));
  assert.equal(status, 201, JSON.stringify(data));
  for (let i = 0; i < 50; i++) {
    const [order] = await find({ q: email("buyer") });
    if (order?.paid && order.total === total) return order;
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.fail("The payment never reached the shop's order");
}
const look = async (id) => (await find({ q: email("buyer") })).find((o) => o.id === id);
const stage = (id, to) => ["POST", `/admin/orders/${id}/stage`, admin, { stage: to }];
const left = async (goods) =>
  (await ok("GET", inShop("goods"), admin)).goods.find((g) => g.id === goods.id)?.stock;
const log = async (id) =>
  (await ok("GET", `/admin/actions?subject_id=${id}`, admin)).actions.map((a) => [a.action, a.subject, a.detail]);

async function mailTo(who, subject) {
  for (let i = 0; i < 50; i++) {
    const query = encodeURIComponent(`to:${email(who)} subject:"${subject}"`);
    const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=${query}`)).json();
    if (messages[0]) return (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json();
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.fail(`No email "${subject}" for ${who}`);
}

before(async () => {
  execFileSync("npx", ["medusa", "user", "-e", email("admin"), "-p", password], { stdio: "pipe" });
  admin = await signIn("user", "admin");
  photo = await upload();
  store = { "x-publishable-api-key": (await ok("GET", "/storefront")).publishable_key };
  ({ seller: shop } = await ok("POST", "/vendor/sellers", await signIn("member", "vendor", "/register"), {
    name: `Kiln ${run}`,
    email: email("vendor"),
    member_email: email("vendor"),
    currency_code: "ils",
  }));
  await ok("POST", `/admin/sellers/${shop.id}/approve`, admin, {});
  vendor = { ...(await signIn("member", "vendor")), "x-seller-id": shop.id };
  const fresh = await signIn("customer", "buyer", "/register");
  await ok("POST", "/store/customers", { ...store, ...fresh }, { email: email("buyer"), first_name: "Sam" });
  buyer = await signIn("customer", "buyer");
});

test("an admin runs a shop from the inside, and it stays the shop's own", async () => {
  const { product_categories } = await ok("GET", "/store/product-categories", store);
  const category = product_categories[0].id;
  const delivery = { fee: 5, packs: 1, arrives: 3 };
  ({ goods: mug } = await ok("POST", inShop("goods"), admin, { ...thing("Mug", 20, 6), category, delivery }));
  ({ goods: bowl } = await ok("POST", inShop("goods"), admin, { ...thing("Bowl", 30, 2), category }));

  await ok("POST", inShop(`goods/${mug.id}`), admin, { stock: 9, price: 22 });
  await ok("POST", inShop("goods/delivery"), admin, { ...delivery, fee: 4 });
  // The vendor finds the same goods and can go on with them.
  const mine = await ok("GET", "/vendor/goods", vendor);
  assert.equal(mine.goods.length, 2);
  assert.deepEqual([mine.delivery.fee, mine.goods.find((g) => g.id === mug.id).stock], [4, 9]);
  await ok("POST", `/vendor/goods/${mug.id}`, vendor, { price: 20, name: `Cup ${run}` });

  await ok("DELETE", inShop(`goods/${bowl.id}`), admin);
  await ok("POST", inShop(`goods/${bowl.id}/restore`), admin, {});
  const actions = (await log(bowl.id)).map(([action]) => action);
  assert.deepEqual(actions, ["goods.restore", "goods.delete"]);
  assert.deepEqual((await log(mug.id))[0], ["goods.update", `Mug ${run}`, "stock, price"]);
  assert.equal((await log(shop.id))[0][0], "shops.delivery");
  await refused(/Unknown shop/, "GET", "/admin/shops/sel_other/goods", admin);
});

test("an admin sees every order and moves it all the way to the door", async () => {
  const order = await buy(mug, 2, 44);
  assert.deepEqual(
    [order.state, order.paid, order.refunded, order.owed, order.shop.name, order.address.name],
    ["waiting", 44, 0, false, shop.name, address.name],
  );
  for (const q of [String(order.number), `Kiln ${run}`, `cup ${run}`])
    assert.ok((await find({ q })).some((o) => o.id === order.id), q);
  assert.deepEqual(await find({ q: "%" }), []);
  assert.deepEqual((await find({ q: run, state: "waiting" })).map((o) => o.id), [order.id]);
  assert.deepEqual(await find({ q: run, state: "sent" }), []);

  await ok("POST", `/admin/orders/${order.id}`, admin, {
    shipping_address: { first_name: "Sam", last_name: "de Vries", address_1: "2 Test Street", city: "Test", postal_code: "10001" },
  });
  assert.equal((await look(order.id)).address.street, "2 Test Street");

  await refused(/Only a parcel/, ...stage(order.id, "delivered"));
  await ok(...stage(order.id, "packed"));
  await ok(...stage(order.id, "waiting"));
  await ok(...stage(order.id, "sent"));
  await mailTo("buyer", `Your parcel from ${shop.name} is on its way`);
  await ok(...stage(order.id, "delivered"));
  await ok(...stage(order.id, "delivered"));
  assert.equal((await look(order.id)).state, "delivered");
  assert.deepEqual((await log(order.id))[0], ["orders.stage", `Order ${order.number}`, "delivered"]);
  const { order_groups } = await ok("GET", "/store/order-groups", { ...store, ...buyer });
  const { parcels } = await ok("GET", `/storefront/orders/${order_groups[0].id}`, buyer);
  assert.equal(parcels[0].stage, 3);
});

test("a refund never gives back more than was paid, and a second click does nothing", async () => {
  const order = await buy(mug, 1, 24);
  const refund = (amount, refunded, reason = "It came broken.") =>
    ["POST", `/admin/orders/${order.id}/refund`, admin, { amount, refunded, reason }];
  await refused(/reason/, ...refund(4, 0, " "));
  await refused(/more than/, ...refund(24.01, 0));
  const twice = await Promise.all([call(...refund(4.5, 0)), call(...refund(4.5, 0))]);
  assert.deepEqual(twice.map((r) => r.status).sort(), [204, 400]);
  assert.equal((await look(order.id)).refunded, 4.5);
  const { Text } = await mailTo("buyer", "You get ₪4.50 back");
  assert.match(Text, /It came broken/);

  await ok(...refund(19.5, 4.5));
  assert.equal((await look(order.id)).refunded, 24);
  await refused(/more than/, ...refund(1, 24));
  assert.deepEqual((await log(order.id))[0], ["orders.refund", `Order ${order.number}`, "₪19.50. It came broken."]);
});

test("a cancelled order gives back the money and the goods", async () => {
  const before = await left(mug);
  const order = await buy(mug, 2, 44);
  assert.equal(await left(mug), before - 2);
  await ok(...stage(order.id, "packed"));
  await ok("POST", `/admin/orders/${order.id}/refund`, admin, { amount: 4, refunded: 0, reason: "Late." });
  const cancel = ["POST", `/admin/orders/${order.id}/call-off`, admin, { reason: "The shop is closed." }];
  await ok(...cancel);
  const after = await look(order.id);
  assert.deepEqual([after.state, after.refunded], ["cancelled", 44]);
  assert.equal(await left(mug), before);
  await mailTo("buyer", `Your order from ${shop.name} is cancelled`);
  await mailTo("vendor", `Don't send order ${order.number}`);
  await refused(/cancelled/, ...stage(order.id, "sent"));

  const sent = await buy(mug, 1, 24);
  await ok(...stage(sent.id, "sent"));
  await refused(/already left/, "POST", `/admin/orders/${sent.id}/call-off`, admin, { reason: "Too late." });
  await refused(/already paid/, "POST", `/admin/orders/${sent.id}/charge`, admin, {});
});

test("a payment that was never taken can be taken later", async () => {
  // Straight through the backend's own routes, which only reserve the money.
  const headers = { ...store, ...buyer };
  const { regions } = await ok("GET", "/store/regions", store);
  const { cart } = await ok("POST", "/store/carts", headers, {
    region_id: regions[0].id,
    email: email("buyer"),
    metadata: { method: "card" },
  });
  await ok("POST", `/store/carts/${cart.id}`, headers, {
    shipping_address: { first_name: "Sam", address_1: "1 Test Street", city: "Test", country_code: "ps" },
  });
  await ok("POST", `/store/carts/${cart.id}/line-items`, headers, { offer_id: mug.id, quantity: 1 });
  const { shipping_options } = await ok("GET", `/store/shipping-options?cart_id=${cart.id}`, headers);
  const [option] = Object.values(shipping_options).flat();
  await ok("POST", `/store/carts/${cart.id}/shipping-methods`, headers, { option_id: option.id });
  const { payment_collection } = await ok("POST", "/store/payment-collections", headers, { cart_id: cart.id });
  await ok("POST", `/store/payment-collections/${payment_collection.id}/payment-sessions`, headers, {
    provider_id: "pp_system_default",
  });
  await ok("POST", `/store/carts/${cart.id}/complete`, headers);

  const [order] = await find({ q: email("buyer") });
  assert.deepEqual([order.owed, order.paid], [true, 0]);
  await refused(/Nothing was paid/, "POST", `/admin/orders/${order.id}/refund`, admin, { amount: 1, refunded: 0, reason: "x" });
  await ok("POST", `/admin/orders/${order.id}/charge`, admin, {});
  for (let i = 0; i < 50 && !(await look(order.id)).paid; i++) await new Promise((done) => setTimeout(done, 100));
  const paid = await look(order.id);
  assert.deepEqual([paid.owed, paid.paid], [false, order.total]);
});

test("a way to pay can be turned off for the whole market", async () => {
  const methods = async (path, who) => (await ok("GET", path, who)).methods;
  try {
    await ok("POST", "/admin/payment-methods", admin, { off: ["card"] });
    assert.deepEqual(await methods("/storefront/checkout", buyer), [{ id: "cash", test: false }]);
    assert.equal((await methods("/vendor/payments", vendor)).find((m) => m.id === "card").works, false);
    assert.equal((await checkout(purchase(mug, 1, 24))).data.message, "You can't pay this way right now.");
  } finally {
    await ok("POST", "/admin/payment-methods", admin, { off: [] });
  }
  assert.deepEqual((await methods("/storefront/checkout", buyer))[0], { id: "card", test: true });

  await ok("POST", inShop("payments"), admin, { methods: [] });
  assert.match((await checkout(purchase(mug, 1, 24))).data.message, /can't be paid this way/);
  assert.deepEqual((await log(shop.id))[0], ["shops.payments", shop.name, "none"]);
  await ok("POST", inShop("payments"), admin, { methods: ["card"] });
});

test("a deleted customer is gone, their orders stay, and the email is free again", async () => {
  const [order] = await find({ q: email("buyer") });
  await ok("POST", `/admin/customers/${order.customer.id}`, admin, { first_name: "Sammy", last_name: "Vries" });
  assert.equal((await ok("GET", "/store/customers/me", { ...store, ...buyer })).customer.first_name, "Sammy");
  assert.ok((await find({ customer_id: order.customer.id })).length > 1);

  await ok("DELETE", `/admin/customers/${order.customer.id}`, admin);
  assert.ok((await checkout(purchase(mug, 1, 24))).status >= 400);
  assert.ok(await look(order.id));
  await signIn("customer", "buyer", "/register");
});

test("an admin invites another one, and a removed admin is out at once", async () => {
  const { invite } = await ok("POST", "/admin/invites", admin, { email: email("second") });
  const { Text } = await mailTo("second", "Run the market with us");
  assert.ok(Text.includes(`/office/join#${invite.token}`));
  const fresh = await signIn("user", "second", "/register");
  await ok("POST", `/admin/invites/accept?token=${invite.token}`, fresh, { email: email("second") });
  const second = await signIn("user", "second");
  const { user } = await ok("GET", "/admin/users/me", second);

  await ok("DELETE", `/admin/users/${user.id}`, admin);
  assert.equal((await call("GET", "/admin/parcels", second)).status, 401);
  assert.deepEqual((await log(user.id))[0].slice(0, 2), ["users.delete", email("second")]);
  const me = await ok("GET", "/admin/users/me", admin);
  assert.ok((await call("DELETE", `/admin/users/${me.user.id}`, admin)).status >= 400);
});

test("nobody else gets in", async () => {
  const doors = [
    ["GET", "/admin/parcels"],
    ["GET", inShop("goods")],
    ["POST", inShop("payments"), { methods: [] }],
    ["GET", "/admin/payment-methods"],
    ["POST", "/admin/payment-methods", { off: ["card"] }],
    ...["stage", "refund", "call-off", "charge"].map((what) => ["POST", `/admin/orders/x/${what}`, { reason: "x" }]),
  ];
  for (const [method, path, body] of doors)
    for (const who of [{}, vendor, buyer])
      assert.equal((await call(method, path, who, body)).status, 401, path);
});
