import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import pg from "pg";

// Proves that a bag from several shops becomes one paid order, and that nobody pays anything they didn't see.
const API = process.env.API_URL ?? "http://localhost:9000";
const MAIL = process.env.MAIL_API_URL ?? "http://mail:8025";
const run = `buy${Date.now().toString(36)}`;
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
const bearer = (token) => ({ authorization: `Bearer ${token}` });
const signIn = async (actor, who, action = "") =>
  bearer((await ok("POST", `/auth/${actor}/emailpass${action}`, {}, { email: email(who), password })).token);

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
after(() => db.end());

let admin;
let store;
let clay;
let audio;
let mug;
let phones;
let buyer;

async function openShop(name) {
  const { seller } = await ok("POST", "/vendor/sellers", await signIn("member", name, "/register"), {
    name: `${name} ${run}`,
    email: email(name),
    member_email: email(name),
    currency_code: "ils",
  });
  await ok("POST", `/admin/sellers/${seller.id}/approve`, admin, {});
  return { seller, headers: { ...(await signIn("member", name)), "x-seller-id": seller.id } };
}
const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
async function sell({ headers }, name, price, stock, fee) {
  const form = new FormData();
  form.append("files", new Blob([pixel], { type: "image/png" }), "photo.png");
  const sent = await fetch(`${API}/vendor/uploads`, { method: "POST", headers, body: form });
  const { files } = await sent.json();
  const { product_categories } = await ok("GET", "/store/product-categories", store);
  const { goods } = await ok("POST", "/vendor/goods", headers, {
    name: `${name} ${run}`,
    about: "Made for a test.",
    price,
    stock,
    category: product_categories[0].id,
    photos: [files[0].url],
    width: null,
    height: null,
    cutout: false,
    hidden: false,
    delivery: { fee, packs: 1, arrives: 3 },
  });
  return goods;
}
async function customer(who) {
  const fresh = await signIn("customer", who, "/register");
  await ok("POST", "/store/customers", { ...store, ...fresh }, { email: email(who), first_name: "Sam" });
  return signIn("customer", who);
}
const address = { name: "Sam de Vries", street: "1 Test Street", city: "Test", postcode: "10001", country: "ps" };
const order = (items, total, more) => ({ key: randomUUID(), items, total, address, method: "card", ...more });
const one = (goods, count = 1) => ({ offer: goods.id, count });
const buy = (body, headers = buyer) => call("POST", "/storefront/checkout", headers, body);
const groups = async (headers) =>
  (await ok("GET", "/store/order-groups", { ...store, ...headers })).order_groups;
const left = async (goods) =>
  (await ok("POST", "/storefront/bag", {}, { offers: [goods.id] })).products[0]?.stock;

before(async () => {
  await db.connect();
  execFileSync("npx", ["medusa", "user", "-e", email("admin"), "-p", password], { stdio: "pipe" });
  admin = await signIn("user", "admin");
  store = { "x-publishable-api-key": (await ok("GET", "/storefront")).publishable_key };
  clay = await openShop("clay");
  audio = await openShop("audio");
  mug = await sell(clay, "Mug", 24.5, 3, 8);
  phones = await sell(audio, "Phones", 249, 5, 6);
  buyer = await customer("buyer");
});

test("only a signed-in customer can buy", async () => {
  const body = order([one(mug)], 32.5);
  assert.equal((await buy(body, {})).status, 401);
  assert.equal((await buy(body, clay.headers)).status, 401);

  // Also not by going around the checkout.
  const { regions } = await ok("GET", "/store/regions", store);
  const { cart } = await ok("POST", "/store/carts", store, { region_id: regions[0].id, email: email("guest") });
  await ok("POST", `/store/carts/${cart.id}/line-items`, store, { offer_id: mug.id, quantity: 1 });
  const { shipping_options } = await ok("GET", `/store/shipping-options?cart_id=${cart.id}`, store);
  const [option] = Object.values(shipping_options).flat();
  await ok("POST", `/store/carts/${cart.id}/shipping-methods`, store, { option_id: option.id });
  const { payment_collection } = await ok("POST", "/store/payment-collections", store, { cart_id: cart.id });
  await ok("POST", `/store/payment-collections/${payment_collection.id}/payment-sessions`, store, {
    provider_id: "pp_system_default",
  });
  const guest = await call("POST", `/store/carts/${cart.id}/complete`, store);
  assert.equal(guest.data.message, "Sign in before you buy.");
  assert.equal(await left(mug), 3);
});

test("an admin and a vendor can't buy, also not with a customer account", async () => {
  assert.equal((await buy(order([one(mug)], 32.5), admin)).status, 401);
  const joined = await call("POST", "/store/customers", { ...store, ...(await signIn("customer", "admin")) }, { email: email("admin"), first_name: "Boss" });
  assert.equal(joined.data.message, "This email belongs to an admin.");
  // Accounts from before that rule, whose customer has the email of someone who runs a shop or the market.
  const shopper = await customer("shopper");
  const rename = (from, to) =>
    db.query("update customer set email = $2 where email = $1 and has_account", [from, to]);
  for (const [who, message] of [
    [email("admin"), "Admins can't buy in their own market."],
    [email("clay"), "Vendors can't buy. They have a shop, not a bag."],
  ]) {
    await rename(email("shopper"), who);
    const answer = await buy(order([one(mug)], 32.5), shopper);
    await rename(who, email("shopper"));
    assert.equal(answer.data.message, message);
  }
  assert.deepEqual(await groups(shopper), []);
  assert.equal(await left(mug), 3);
});

test("a bag from two shops becomes one paid order, split by shop", async () => {
  const body = order([one(mug, 2), one(phones)], 2 * 24.5 + 8 + 249 + 6);
  // The same order twice at the same moment, as after a double click.
  const [first, second] = await Promise.all([buy(body), buy(body)]);
  assert.equal(first.status, 201, JSON.stringify(first.data));
  assert.equal(second.data.order, first.data.order);

  const made = await groups(buyer);
  assert.equal(made.length, 1);
  assert.deepEqual(made[0].orders.map((o) => o.total).sort((a, b) => a - b), [57, 255]);
  assert.equal(await left(mug), 1);
  assert.equal(await left(phones), 4);

  // Each shop sees its own part, and the market's 10% is taken from the goods, not from delivery.
  const { orders } = await ok("GET", "/vendor/orders?fields=id,total,*items", clay.headers);
  assert.deepEqual(orders.map((o) => o.total), [57]);
  const { commission_lines } = await ok(
    "GET",
    `/admin/orders/${orders[0].id}/commission-lines`,
    admin,
  );
  assert.equal(commission_lines.reduce((sum, l) => sum + Number(l.amount), 0), 4.9);

  // The payment is split between the orders in the background.
  const parcels = () => ok("GET", `/storefront/orders/${made[0].id}`, buyer).then((d) => d.parcels);
  let sent = await parcels();
  for (let i = 0; i < 40 && !sent.every((p) => p.paid); i++) {
    await new Promise((done) => setTimeout(done, 250));
    sent = await parcels();
  }
  const [mugs, sound] = sent.sort((a, b) => a.total - b.total);
  assert.deepEqual([mugs.paid, sound.paid], [true, true]);
  assert.deepEqual([mugs.total, mugs.delivery, mugs.stage, mugs.cancelled], [57, 8, 0, false]);
  assert.equal(mugs.seller.id, clay.seller.id);
  assert.equal("email" in mugs.seller, false);
  assert.deepEqual([mugs.items[0].count, mugs.items[0].price, mugs.items[0].finish], [2, 24.5, null]);

  const again = await ok("GET", "/storefront/checkout", buyer);
  assert.deepEqual(again.address, address);
  assert.deepEqual(again.methods, [
    { id: "card", test: true },
    { id: "cash", test: false },
  ]);
});

test("the customer gets a receipt and each shop hears about its own part", async () => {
  const inbox = async (who) => {
    for (let i = 0; i < 40; i++) {
      const res = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email(who)} subject:order`)}`);
      const { messages } = await res.json();
      if (messages.length) {
        const mail = await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`);
        return (await mail.json()).Text;
      }
      await new Promise((done) => setTimeout(done, 250));
    }
    assert.fail(`No email for ${who}`);
  };
  const receipt = await inbox("buyer");
  assert.match(receipt, /Total: ₪312/);
  assert.match(receipt, /2 × Mug/);
  assert.match(receipt, /1 Test Street/);
  const news = await inbox("clay");
  assert.match(news, /2 × Mug/);
  assert.doesNotMatch(news, /Phones/);
});

test("nobody pays an amount they didn't see, or for something that is gone", async () => {
  const refused = async (body) => {
    const { status, data } = await buy(body);
    assert.equal(status, 400, JSON.stringify(data));
    return data.message;
  };
  assert.match(await refused(order([one(phones)], 100)), /changed/);
  assert.match(await refused(order([one(mug, 2)], 57)), /Only 1 left/);
  assert.match(await refused(order([{ offer: "offer_gone", count: 1 }], 1)), /no longer for sale/);
  assert.match(await refused(order([one(phones)], 255, { method: "paypal" })), /can't pay this way/);
  assert.match(
    await refused(order([one(phones)], 255, { address: { ...address, country: "fr" } })),
    /deliver to that country/,
  );
  // The market takes cash, but this shop doesn't yet.
  assert.match(await refused(order([one(phones)], 255, { method: "cash" })), /can't be paid this way/);
  assert.equal((await buy(order([one(mug)], 32.5, { address: { ...address, street: " " } }))).status, 400);

  // A shop that only takes cash can't be paid by card.
  const { metadata } = audio.seller;
  await ok("POST", "/vendor/sellers/me", audio.headers, {
    metadata: { ...metadata, delivery: 6, packs: 1, arrives: 3, payments: ["cash"] },
  });
  assert.match(await refused(order([one(phones)], 255)), /can't be paid this way/);
  assert.equal((await groups(buyer)).length, 1);
  assert.equal(await left(phones), 4);
});

test("two people can't buy the last one", async () => {
  const other = await customer("other");
  const both = await Promise.all([buy(order([one(mug)], 32.5)), buy(order([one(mug)], 32.5), other)]);
  assert.deepEqual(both.map((b) => b.status).sort(), [201, 400], JSON.stringify(both.map((b) => b.data)));
  assert.equal(await left(mug), 0);
});

test("an order is only for the person who made it", async () => {
  const [mine] = await groups(buyer);
  const other = await signIn("customer", "other");
  const look = (headers) => call("GET", `/storefront/orders/${mine.id}`, headers);
  assert.equal((await look(buyer)).status, 200);
  assert.equal((await look(other)).status, 404);
  assert.equal((await look({})).status, 401);

  const list = async (headers) => (await ok("GET", "/storefront/orders", headers)).orders;
  const listed = (await list(buyer)).find((o) => o.id === mine.id);
  assert.ok(listed.parcels.length, JSON.stringify(listed));
  for (const parcel of listed.parcels)
    assert.ok(parcel.items.length && parcel.seller.name && parcel.total > 0, JSON.stringify(parcel));
  assert.ok((await list(other)).every((o) => o.id !== mine.id));
  assert.equal((await call("GET", "/storefront/orders", {})).status, 401);
});

test("a shop packs and sends its own parcels, and the customer hears of it", async () => {
  const post = await openShop("post");
  const pot = await sell(post, "Pot", 10, 5, 2);
  assert.equal((await buy(order([one(pot, 2)], 22))).status, 201);
  const [{ id: group }] = (await groups(buyer)).sort((a, b) => b.created_at.localeCompare(a.created_at));

  const list = async (shop = post) => (await ok("GET", "/vendor/parcels", shop.headers)).parcels;
  const [parcel, ...others] = await list();
  assert.equal(others.length, 0);
  assert.equal(parcel.stage, "waiting");
  assert.equal(parcel.items[0].count, 2);
  // Packed in one day and there in three.
  assert.equal(new Date(parcel.arrives_by) - new Date(parcel.send_by), 2 * 24 * 60 * 60 * 1000);
  assert.deepEqual(parcel.address, { name: "Sam de Vries", street: "1 Test Street", city: "10001 Test", country: "ps" });

  const move = (stage, headers = post.headers) => call("POST", `/vendor/parcels/${parcel.id}`, headers, { stage });
  const customerSees = async () => (await ok("GET", `/storefront/orders/${group}`, buyer)).parcels[0].stage;
  // Nobody else can see it or touch it.
  assert.ok((await list(clay)).every((p) => p.id !== parcel.id));
  assert.equal((await move("packed", clay.headers)).status, 404);
  assert.equal((await move("packed", buyer)).status, 401);
  assert.equal((await move("eaten")).status, 400);

  // Twice at the same moment packs it once.
  const twice = await Promise.all([move("packed"), move("packed")]);
  assert.deepEqual(twice.map((t) => t.status), [204, 204], JSON.stringify(twice));
  assert.equal((await list())[0].stage, "packed");
  assert.equal(await customerSees(), 1);
  assert.equal(await left(pot), 3);

  assert.equal((await move("waiting")).status, 204);
  assert.equal((await list())[0].stage, "waiting");
  assert.equal(await customerSees(), 0);
  assert.equal(await left(pot), 3);

  // Straight from the shelf to the courier. From there it doesn't come back.
  assert.equal((await move("sent")).status, 204);
  assert.equal((await list())[0].stage, "sent");
  assert.equal(await customerSees(), 2);
  assert.equal(await left(pot), 3);
  assert.match((await move("packed")).data.message, /already with the courier/);

  for (let i = 0; ; i++) {
    const query = encodeURIComponent(`to:${email("buyer")} subject:"on its way"`);
    const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=${query}`)).json();
    if (messages.length) {
      assert.equal(messages.length, 1);
      const { Text } = await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json();
      assert.match(Text, /2 × Pot/);
      assert.match(Text, new RegExp(`/orders/${group}`));
      break;
    }
    assert.ok(i < 40, "No email about the parcel");
    await new Promise((done) => setTimeout(done, 250));
  }
});

test("a shop chooses how customers can pay it", async () => {
  const till = await openShop("till");
  const cup = await sell(till, "Cup", 10, 5, 2);
  const set = (methods) => call("POST", "/vendor/payments", till.headers, { methods });
  const taken = async () =>
    (await ok("GET", "/vendor/payments", till.headers)).methods.filter((m) => m.on).map((m) => m.id);
  assert.deepEqual(await taken(), ["card"]);

  assert.equal((await set([])).status, 204);
  assert.deepEqual(await taken(), []);
  assert.match((await buy(order([one(cup)], 12))).data.message, /can't be paid this way/);
  assert.match((await set(["paypal"])).data.message, /can't take this way to pay yet/);
  assert.equal((await set(["gold"])).status, 400);
  assert.equal((await call("POST", "/vendor/payments", buyer, { methods: ["card"] })).status, 401);

  // The rest of what the shop saved is still there.
  assert.equal((await set(["card"])).status, 204);
  assert.deepEqual((await ok("GET", "/vendor/goods", till.headers)).delivery, { fee: 2, packs: 1, arrives: 3 });
  assert.equal((await buy(order([one(cup)], 12))).status, 201);
});

test("nobody can buy from a shop that closed for a while, but people can still look", async () => {
  const away = await openShop("away");
  const jar = await sell(away, "Jar", 10, 5, 2);
  const change = (body, headers = away.headers) => call("POST", "/vendor/sellers/me", headers, body);
  assert.equal((await buy(order([one(jar)], 12))).status, 201);

  assert.equal((await change({ metadata: { closed: true } })).status, 200);
  assert.match((await buy(order([one(jar)], 12))).data.message, /is closed for now/);
  // One closed shop stops the whole order, and nothing is paid or taken from the shelf.
  assert.match((await buy(order([one(jar), one(phones)], 267))).data.message, /away.* is closed for now/);
  const { products, sellers } = await ok("POST", "/storefront/bag", {}, { offers: [jar.id] });
  assert.equal(products[0].stock, 4);
  assert.equal(sellers[0].metadata.closed, true);
  const seen = await ok("GET", `/store/sellers?handle=${away.seller.handle}`, store);
  assert.equal(seen.sellers[0].metadata.closed, true);
  // The order from before is still there to pack.
  assert.equal((await ok("GET", "/vendor/parcels", away.headers)).parcels.length, 1);

  // Changing one thing leaves the others alone.
  const name = `gone ${run}`;
  assert.equal((await change({ name, handle: away.seller.handle, metadata: { awning: "toys" } })).status, 200);
  const [now] = (await ok("GET", `/store/sellers?handle=${away.seller.handle}`, store)).sellers;
  assert.equal(now.name, name);
  assert.deepEqual(now.metadata, { delivery: 2, packs: 1, arrives: 3, closed: true, awning: "toys" });
  assert.match((await change({ name: clay.seller.name })).data.message, /exist/i);
  assert.equal((await change({ metadata: { closed: false } }, { ...away.headers, "x-seller-id": clay.seller.id })).status >= 400, true);

  assert.equal((await change({ metadata: { closed: false } })).status, 200);
  assert.equal((await buy(order([one(jar)], 12))).status, 201);
});
