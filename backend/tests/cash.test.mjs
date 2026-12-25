import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";

// Proves that people can pay at the door, and that shops owe the market its commission for it.
const API = process.env.API_URL ?? "http://localhost:9000";
const MAIL = process.env.MAIL_API_URL ?? "http://mail:8025";
const run = `cash${Date.now().toString(36)}`;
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
let stranger;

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
  method: "cash",
});
const checkout = (body) => call("POST", "/storefront/checkout", buyer, body);

const find = async (query) => (await ok("GET", `/admin/parcels?${new URLSearchParams(query)}`, admin)).orders;
async function buy(goods, count, total) {
  const { status, data } = await checkout(purchase(goods, count, total));
  assert.equal(status, 201, JSON.stringify(data));
  const orders = await find({ q: email("buyer") });
  const order = orders.sort((a, b) => b.number - a.number)[0];
  assert.equal(order.total, total);
  return { ...order, group: data.order };
}
const look = async (id) => (await find({ q: email("buyer") })).find((o) => o.id === id);
const stage = (id, to) => ["POST", `/admin/orders/${id}/stage`, admin, { stage: to }];
const left = async (goods) =>
  (await ok("GET", inShop("goods"), admin)).goods.find((g) => g.id === goods.id)?.stock;
const log = async (id) =>
  (await ok("GET", `/admin/actions?subject_id=${id}`, admin)).actions.map((a) => [a.action, a.subject, a.detail]);

async function mailTo(who, words) {
  for (let i = 0; i < 50; i++) {
    const query = encodeURIComponent(`to:${email(who)} "${words}"`);
    const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=${query}`)).json();
    if (messages[0]) return (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json();
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.fail(`No email with "${words}" for ${who}`);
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
  await ok("POST", "/store/customers", { ...store, ...fresh }, { email: email("buyer"), first_name: "Sam", last_name: "de Vries" });
  buyer = await signIn("customer", "buyer");
  const other = await signIn("customer", "other", "/register");
  await ok("POST", "/store/customers", { ...store, ...other }, { email: email("other"), first_name: "Omar" });
  stranger = await signIn("customer", "other");
  await ok("POST", "/vendor/goods/delivery", vendor, { fee: 20, packs: 1, arrives: 3 });
  const { product_categories } = await ok("GET", "/store/product-categories", store);
  const category = product_categories[0].id;
  await ok("POST", "/vendor/payments", vendor, { methods: ["card", "cash"] });
  mug = (await ok("POST", "/vendor/goods", vendor, { ...thing("Mug", 65, 10), category })).goods;
  bowl = (await ok("POST", "/vendor/goods", vendor, { ...thing("Bowl", 40, 5), category })).goods;
});



const owes = () => ok("GET", "/vendor/cash", vendor);
const cash = (id, got) => ["POST", `/vendor/parcels/${id}/cash`, vendor, { got }];
const mine = async (id) => (await ok("GET", "/vendor/parcels", vendor)).parcels.find((p) => p.id === id);
const seen = async (order) =>
  (await ok("GET", `/storefront/orders/${order.group}`, buyer)).parcels.find((p) => p.id === order.id);
const debt = async () => (await ok("GET", "/admin/cash", admin)).shops.find((s) => s.id === shop.id);

let first;

test("cash works in a shop that takes nothing else, and card doesn't", async () => {
  await ok("POST", "/vendor/payments", vendor, { methods: ["cash"] });
  await refused(/can't be paid this way/, "POST", "/storefront/checkout", buyer, { ...purchase(bowl, 1, 60), method: "card" });
  const order = await buy(bowl, 1, 60);
  await ok("POST", `/admin/orders/${order.id}/call-off`, admin, { reason: "Only a try" });
  await ok("POST", "/vendor/payments", vendor, { methods: ["card", "cash"] });
});

test("a cash order is unpaid until the shop has the money, and then the shop owes 10% of the goods", async () => {
  first = await buy(mug, 2, 150);
  assert.deepEqual([first.cash, first.paid, first.refunded], [true, 0, 0]);
  assert.deepEqual([(await seen(first)).cash, (await seen(first)).paid], [true, false]);
  assert.match((await mailTo("vendor", `Order ${first.number}, `)).Text, /₪150 in cash at the door/);
  assert.match((await mailTo("buyer", "Thank you for your order")).Text, /You pay in cash at the door/);

  await refused(/courier first/, ...cash(first.id, true));
  await ok("POST", `/vendor/parcels/${first.id}`, vendor, { stage: "sent" });
  assert.match((await mailTo("buyer", "on its way")).Text, /Have ₪150 in cash ready/);
  assert.equal((await mine(first.id)).cash, true);
  await refused(/./, "POST", `/vendor/parcels/${first.id}/cash`, buyer, { got: true });

  // Twice at the same moment counts once.
  await Promise.all([ok(...cash(first.id, true)), ok(...cash(first.id, true))]);
  const { owed, limit, lines, month, sent } = await owes();
  assert.deepEqual([owed, limit, month, sent], [13, 500, 150, null]);
  assert.equal(lines.length, 1);
  assert.deepEqual([lines[0].cash, lines[0].goods, lines[0].amount, lines[0].who], [150, 130, 13, "Sam V."]);
  assert.equal(await mine(first.id), undefined);
  const parcel = await seen(first);
  assert.deepEqual([parcel.paid, Boolean(parcel.arrived)], [true, true]);
  assert.equal((await look(first.id)).paid, 150);
  await refused(/already have the money/, ...cash(first.id, false));
});

test("a parcel that nobody takes is cancelled and its things are for sale again", async () => {
  const before = await left(mug);
  const order = await buy(mug, 3, 215);
  assert.equal(await left(mug), before - 3);
  await ok("POST", `/vendor/parcels/${order.id}`, vendor, { stage: "sent" });
  await Promise.all([ok(...cash(order.id, false)), ok(...cash(order.id, false))]);
  assert.equal(await left(mug), before);
  assert.equal((await seen(order)).cancelled, true);
  assert.equal(await mine(order.id), undefined);
  assert.equal((await owes()).owed, 13);
  assert.match((await mailTo("buyer", "is cancelled")).Text, /You pay nothing/);
  await refused(/cancelled/, ...cash(order.id, true));
});

test("the customer can say first that it is there, and the shop still has to say that it has the money", async () => {
  const order = await buy(bowl, 1, 60);
  await ok("POST", `/vendor/parcels/${order.id}`, vendor, { stage: "sent" });
  await ok("POST", `/storefront/parcels/${order.id}`, buyer, { arrived: true });
  assert.equal((await mine(order.id)).here, true);
  await refused(/customer's door/, ...cash(order.id, false));
  await ok(...cash(order.id, true));
  assert.equal((await owes()).owed, 17);
  await refused(/already has your money/, "POST", `/storefront/parcels/${order.id}`, buyer, { arrived: false });
});

test("money that goes back takes its commission with it", async () => {
  await ok("POST", `/admin/orders/${first.id}/refund`, admin, { amount: 65, reason: "One mug broke", refunded: 0 });
  const { owed, lines } = await owes();
  assert.equal(owed, 10.5);
  assert.deepEqual([lines[0].kind, lines[0].cash, lines[0].amount, lines[0].note], ["back", 65, -6.5, "One mug broke"]);
  assert.equal((await look(first.id)).refunded, 65);
  assert.match((await mailTo("vendor", "Give ₪65 back")).Text, /give it to them yourself/);
  // Delivery never had a commission.
  await ok("POST", `/admin/orders/${first.id}/refund`, admin, { amount: 85, reason: "And the rest", refunded: 65 });
  assert.equal((await owes()).owed, 4);
  assert.equal((await seen(first)).refunded, true);
});

test("at its limit a shop can't be paid in cash until it paid the market", async () => {
  await ok("POST", "/admin/cash", admin, { limit: 100, where: "Bank of Test, 123" });
  await refused(/./, "POST", "/admin/cash", admin, { limit: 5, where: "" });
  await refused(/./, "POST", "/admin/cash", vendor, { limit: 500, where: "" });
  const dear = (await ok("POST", "/vendor/goods", vendor, {
    ...thing("Vase", 960, 3),
    category: (await ok("GET", "/store/product-categories", store)).product_categories[0].id,
  })).goods;
  const order = await buy(dear, 1, 980);
  await ok("POST", `/vendor/parcels/${order.id}`, vendor, { stage: "sent" });
  await ok(...cash(order.id, true));
  const { owed, where } = await owes();
  assert.deepEqual([owed, where], [100, "Bank of Test, 123"]);
  assert.ok((await ok("GET", "/storefront/checkout", buyer)).no_cash.includes(shop.id));
  await refused(/can't take cash right now/, "POST", "/storefront/checkout", buyer, purchase(mug, 1, 85));

  await refused(/amount changed/, "POST", "/vendor/cash", vendor, { amount: 99 });
  await ok("POST", "/vendor/cash", vendor, { amount: 100 });
  await refused(/still looks/, "POST", "/vendor/cash", vendor, { amount: 100 });
  let mineNow = await owes();
  assert.deepEqual([mineNow.owed, mineNow.sent.amount, mineNow.sent.lines.length], [0, 100, 5]);
  assert.ok(!(await ok("GET", "/storefront/checkout", buyer)).no_cash.includes(shop.id));
  assert.equal((await debt()).sent.amount, 100);

  await ok("POST", "/vendor/cash/unsent", vendor);
  assert.equal((await owes()).owed, 100);
  await ok("POST", "/vendor/cash", vendor, { amount: 100 });
  await ok("POST", `/admin/cash/${shop.id}/missing`, admin);
  assert.match((await mailTo("vendor", "didn't arrive")).Text, /can't find it/);
  mineNow = await owes();
  assert.deepEqual([mineNow.owed, mineNow.sent], [100, null]);

  await ok("POST", "/vendor/cash", vendor, { amount: 100 });
  await ok("POST", `/admin/cash/${shop.id}/arrived`, admin, { amount: 100 });
  const after = await debt();
  assert.deepEqual([after.owed, after.sent], [0, null]);
  assert.ok(after.paid_at);
  await refused(/nothing to pay|amount changed/, "POST", `/admin/cash/${shop.id}/arrived`, admin, { amount: 100 });
  const names = (await ok("GET", `/admin/actions?subject_id=${shop.id}`, admin)).actions.map((a) => a.subject);
  assert.ok(names.includes(shop.name));
  await ok("POST", "/admin/cash", admin, { limit: 500, where: "" });
});

test("a return of a cash order: the shop gives the money back itself", async () => {
  const order = await buy(bowl, 2, 100);
  await ok("POST", `/vendor/parcels/${order.id}`, vendor, { stage: "sent" });
  await ok(...cash(order.id, true));
  assert.equal((await owes()).owed, 8);
  const { id } = await ok("POST", "/storefront/returns", buyer, {
    order: order.id,
    items: [{ id: order.items[0].id, count: 1, reason: "wrong" }],
  });
  await ok("POST", `/storefront/returns/${id}`, buyer, { to: "sent" });
  assert.equal((await ok("GET", "/vendor/boxes", vendor)).returns.find((b) => b.id === id).cash, true);
  await ok("POST", `/vendor/boxes/${id}/here`, vendor);
  await ok("POST", `/vendor/boxes/${id}/settle`, vendor, { places: { [order.items[0].id]: "sell" } });
  // The bowl and the courier, but the commission was only on the bowl.
  const { owed, lines } = await owes();
  assert.deepEqual([owed, lines[0].cash, lines[0].amount], [4, 60, -4]);
  assert.match((await mailTo("buyer", "You get ₪60 back")).Text, /You paid in cash, so the shop gives it back itself/);
});

test("an admin can cancel a cash order before it leaves, and does the shop's part from the office", async () => {
  const order = await buy(mug, 1, 85);
  await ok("POST", `/admin/orders/${order.id}/call-off`, admin, { reason: "Wrong address" });
  assert.match((await mailTo("buyer", "Wrong address")).Text, /You pay nothing for it/);
  const next = await buy(mug, 1, 85);
  await ok(...stage(next.id, "sent"));
  await ok("POST", inShop(`parcels/${next.id}/cash`), admin, { got: true });
  assert.ok((await ok("GET", inShop("cash"), admin)).owed > 0);
  assert.ok((await log(next.id)).length > 1);
});
