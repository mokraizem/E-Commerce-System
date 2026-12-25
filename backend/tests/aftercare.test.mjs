import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";

// Proves what happens after a parcel left: it arrives, things go back, people write to each other, and the market decides.
const API = process.env.API_URL ?? "http://localhost:9000";
const MAIL = process.env.MAIL_API_URL ?? "http://mail:8025";
const run = `after${Date.now().toString(36)}`;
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
  await ok("POST", "/store/customers", { ...store, ...fresh }, { email: email("buyer"), first_name: "Sam", last_name: "de Vries" });
  buyer = await signIn("customer", "buyer");
  const other = await signIn("customer", "other", "/register");
  await ok("POST", "/store/customers", { ...store, ...other }, { email: email("other"), first_name: "Omar" });
  stranger = await signIn("customer", "other");
  await ok("POST", "/vendor/goods/delivery", vendor, { fee: 20, packs: 1, arrives: 3 });
  const { product_categories } = await ok("GET", "/store/product-categories", store);
  const category = product_categories[0].id;
  mug = (await ok("POST", "/vendor/goods", vendor, { ...thing("Mug", 65, 10), category })).goods;
  bowl = (await ok("POST", "/vendor/goods", vendor, { ...thing("Bowl", 40, 5), category })).goods;
});


/** Buys mugs and brings them to the door. */
async function delivered(count = 2) {
  const order = await buy(mug, count, mug.price * count + 20);
  for (const to of ["packed", "sent"]) await ok(...stage(order.id, to));
  await ok("POST", `/storefront/parcels/${order.id}`, buyer, { arrived: true });
  return order;
}
const mine = async (id) =>
  (await ok("GET", "/storefront/orders", buyer)).orders.flatMap((o) => o.parcels.map((p) => ({ ...p, group: o.id }))).find((p) => p.number === id);
const back = (order, more = {}) => ({
  order: order.id,
  items: [{ id: order.items[0].id, count: 1, reason: "mind", ...more }],
});
const start = async (order, more) => (await ok("POST", "/storefront/returns", buyer, back(order, more))).id;
const see = async (id) => (await ok("GET", `/storefront/returns/${id}`, buyer)).return;
const move = (id, to, who = buyer) => ["POST", `/storefront/returns/${id}`, who, { to }];
const boxes = async () => (await ok("GET", "/vendor/boxes", vendor)).returns;

test("only the customer says that a parcel is there, and can take it back", async () => {
  const order = await buy(mug, 1, 85);
  const say = (arrived, who = buyer) => ["POST", `/storefront/parcels/${order.id}`, who, { arrived }];
  await refused(/still in the shop/, ...say(true));
  for (const to of ["packed", "sent"]) await ok(...stage(order.id, to));
  assert.equal((await call(...say(true, stranger))).status, 404);
  assert.equal((await call(...say(true, {}))).status, 401);

  // Two clicks at once count as one.
  await Promise.all([ok(...say(true)), ok(...say(true))]);
  assert.equal((await look(order.id)).state, "delivered");
  assert.equal((await find({ q: email("buyer"), state: "delivered" })).length, 1);
  assert.equal((await ok("GET", "/vendor/parcels", vendor)).parcels.some((p) => p.id === order.id), false);
  const parcel = await mine(order.number);
  assert.equal(parcel.state, "delivered");
  const days = (new Date(parcel.back_until) - new Date(parcel.arrived)) / 86_400_000;
  assert.equal(days, 30, "A shop that didn't choose gives 30 days");
  const detail = (await ok("GET", `/storefront/orders/${parcel.group}`, buyer)).parcels[0];
  assert.equal(detail.stage, 3);
  assert.equal(detail.items[0].left, 1);

  await ok(...say(false));
  assert.equal((await look(order.id)).state, "sent");
  await ok(...say(false));
  // An admin can say it too.
  await ok(...stage(order.id, "delivered"));
  assert.equal((await mine(order.number)).state, "delivered");
});

test("a shop says how long and where, and shortening it doesn't touch what was sold", async () => {
  const before = await delivered(1);
  const rules = (days, address) => ["POST", "/vendor/boxes/rules", vendor, { days, address }];
  assert.equal((await call(...rules(13, "Here"))).status, 400);
  assert.equal((await call(...rules(61, "Here"))).status, 400);
  assert.equal((await call(...rules(30, " "))).status, 400);
  await ok(...rules(14, "14 Test Street, Ramallah"));
  const { days, address } = await ok("GET", "/vendor/boxes", vendor);
  assert.deepEqual([days, address], [14, "14 Test Street, Ramallah"]);
  const daysOf = ({ back_until, arrived }) => (new Date(back_until) - new Date(arrived)) / 86_400_000;
  assert.equal(daysOf(await mine(before.number)), 30);
  assert.equal(daysOf(await mine((await delivered(1)).number)), 14);
  // The address of the shop stays behind its counter.
  const shops = await ok("GET", `/store/sellers?handle=${shop.handle}`, store);
  assert.doesNotMatch(JSON.stringify(shops), /14 Test Street/);
});

test("a thing that broke goes back, with the courier paid by the shop", async () => {
  const order = await delivered(2);
  const stock = await left(mug);
  const photoSent = await fetch(`${API}/storefront/returns/photos`, {
    method: "POST",
    headers: { ...buyer, "content-type": "image/png" },
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
  });
  const { url } = await photoSent.json();
  assert.match(url, /\/media\/.*return-.+\.png$/);
  const fake = await fetch(`${API}/storefront/returns/photos`, { method: "POST", headers: { ...buyer, "content-type": "image/png" }, body: "<svg/>" });
  assert.equal(fake.status, 400);

  await refused(/Not all of this/, "POST", "/storefront/returns", buyer, back(order, { count: 3 }));
  await refused(/Upload the photo/, "POST", "/storefront/returns", buyer, back(order, { photo: "https://example.com/return-1.png" }));
  assert.equal((await call("POST", "/storefront/returns", stranger, back(order))).status, 404);
  const id = await start(order, { reason: "broken", note: "A chip in the rim", photo: url });
  const made = await see(id);
  assert.equal(made.number, `${order.number}-1`);
  assert.deepEqual([made.state, made.goods, made.post, made.address], ["packed", 65, 20, "14 Test Street, Ramallah"]);
  assert.equal((await call("GET", `/storefront/returns/${id}`, stranger)).status, 404);
  assert.equal((await call(...move(id, "sent", stranger))).status, 404);
  await refused(/already send something/, "POST", `/storefront/parcels/${order.id}`, buyer, { arrived: false });

  await ok(...move(id, "sent"));
  await ok(...move(id, "packed"));
  await ok(...move(id, "sent"));
  await refused(/already on its way/, ...move(id, "kept"));
  await mailTo("vendor", "A box from Sam V. is on its way");
  const [box] = await boxes();
  assert.deepEqual([box.who, box.items[0].note, box.items[0].photo], ["Sam V.", "A chip in the rim", url]);
  assert.doesNotMatch(JSON.stringify(box), /example\.com/, "The shop sees no email address");

  const settle = (place) => ["POST", `/vendor/boxes/${id}/settle`, vendor, { places: { [order.items[0].id]: place } }];
  await refused(/has to be here/, ...settle("sell"));
  await ok("POST", `/vendor/boxes/${id}/here`, vendor);
  await mailTo("buyer", `Your box is at ${shop.name}`);
  await refused(/shop already has/, ...move(id, "packed"));
  await refused(/Put everything/, "POST", `/vendor/boxes/${id}/settle`, vendor, { places: {} });
  // A double click pays once.
  await Promise.all([ok(...settle("sell")), ok(...settle("sell"))]);
  assert.equal((await look(order.id)).refunded, 85);
  assert.equal(await left(mug), stock + 1);
  assert.equal((await see(id)).state, "done");
  assert.equal((await boxes()).length, 0);
  await mailTo("buyer", "You get ₪85 back");

  // The courier is paid once per parcel, and only what is left can go back.
  const second = await start(order, { reason: "wrong" });
  assert.deepEqual([(await see(second)).number, (await see(second)).post], [`${order.number}-2`, 0]);
  await refused(/Not all of this/, "POST", "/storefront/returns", buyer, back(order));
  await ok(...move(second, "kept"));
  assert.equal((await call("GET", `/storefront/returns/${second}`, buyer)).status, 404);
  const third = await start(order);
  await ok(...move(third, "sent"));
  await ok("POST", `/vendor/boxes/${third}/here`, vendor);
  await ok("POST", `/vendor/boxes/${third}/settle`, vendor, { places: { [order.items[0].id]: "aside" } });
  assert.equal((await look(order.id)).refunded, 150);
  assert.equal(await left(mug), stock + 1, "What is set aside isn't for sale");
});

test("the market decides when a shop and a customer don't agree", async () => {
  const problem = async (id) => (await ok("GET", "/admin/problems", admin)).problems.find((p) => p.id === id);
  const dispute = async () => {
    const order = await delivered(1);
    const id = await start(order);
    await refused(/has to be here/, "POST", `/vendor/boxes/${id}/dispute`, vendor, { reason: "Nothing came" });
    await ok("POST", `/vendor/boxes/${id}/here`, vendor);
    await ok("POST", `/vendor/boxes/${id}/dispute`, vendor, { reason: "The box was empty" });
    return { order, id };
  };
  const { order, id } = await dispute();
  await mailTo("buyer", "The market looks at your return");
  assert.deepEqual([(await problem(id)).claim, (await problem(id)).claimed_by], ["The box was empty", "shop"]);
  await refused(/has to be here/, "POST", `/vendor/boxes/${id}/settle`, vendor, { places: { [order.items[0].id]: "sell" } });
  assert.equal((await call("GET", "/admin/problems", vendor)).status, 401);

  await ok("POST", `/admin/problems/${id}/ask`, admin, { reason: "Do you have a photo?" });
  assert.equal((await boxes()).find((b) => b.id === id).question, "Do you have a photo?");
  await ok("POST", `/vendor/boxes/${id}/dispute`, vendor, { reason: "No, sorry" });
  assert.match((await problem(id)).claim, /The box was empty\n\nThe shop: No, sorry/);
  const decide = (box, side) => ["POST", `/admin/problems/${box}/decide`, admin, { side, reason: "The courier lost it." }];
  await ok(...decide(id, "customer"));
  assert.equal((await look(order.id)).refunded, 65);
  assert.deepEqual([(await see(id)).state, (await see(id)).verdict], ["done", "The courier lost it."]);
  await refused(/already decided/, ...decide(id, "shop"));
  assert.deepEqual((await log(id)).map(([action, subject]) => [action, subject]), [
    ["problems.decide", `Return ${order.number}-1`],
    ["problems.ask", `Return ${order.number}-1`],
  ]);

  const other = await dispute();
  await ok(...decide(other.id, "shop"));
  assert.equal((await look(other.order.id)).refunded, 0);
  assert.equal((await see(other.id)).state, "refused");
  await refused(/Not all of this/, "POST", "/storefront/returns", buyer, back(other.order));

  // A customer waits a week before asking the market.
  const slow = await start(await delivered(1));
  await ok(...move(slow, "sent"));
  await refused(/few more days/, "POST", `/storefront/returns/${slow}/market`, buyer, { reason: "Nothing happens" });
});

test("customers and shops write to each other without seeing an address", async () => {
  const talk = `/storefront/messages/${shop.handle}`;
  const things = (await ok("GET", talk, stranger)).talk.things;
  assert.ok(things.some((t) => t.name === mug.name));
  assert.equal((await call("POST", talk, stranger, { text: "  " })).status, 400);
  for (const nobody of [{}, vendor])
    assert.equal((await call("POST", talk, nobody, { text: "Hello" })).status, 401);
  assert.equal((await call("POST", talk, {}, { text: "Hello" })).status, 401);
  assert.equal((await call("POST", talk, stranger, { text: "Hi", thing: "prod_other" })).status, 400);
  await ok("POST", talk, stranger, { text: "Can it go in the dishwasher?", thing: things[0].id });
  const letter = await mailTo("vendor", `Omar wrote to ${shop.name}`);
  assert.doesNotMatch(letter.Text + JSON.stringify(letter.ReplyTo), /other-/);

  const [first] = (await ok("GET", "/vendor/messages", vendor)).talks;
  assert.deepEqual([first.name, first.last.text, first.last.is_new, first.last.mine], ["Omar", "Can it go in the dishwasher?", true, false]);
  const own = `/vendor/messages/${first.customer}`;
  await ok("POST", `${own}/seen`, vendor);
  assert.equal((await ok("GET", "/vendor/messages", vendor)).talks[0].last.is_new, false);
  await ok("POST", own, vendor, { text: "Yes, it can." });
  const answer = await mailTo("other", `${shop.name} answered you`);
  assert.doesNotMatch(answer.Text + JSON.stringify(answer.ReplyTo), /vendor-/);
  const open = (await ok("GET", talk, stranger)).talk;
  assert.deepEqual(open.notes.map((n) => [n.mine, n.text, n.thing?.name ?? null]), [
    [true, "Can it go in the dishwasher?", things[0].name],
    [false, "Yes, it can.", null],
  ]);
  assert.equal((await ok("GET", "/storefront/messages", stranger)).talks[0].last.is_new, true);
  assert.doesNotMatch(JSON.stringify([first, open]), /@example\.com/);

  // A shop can write first to someone who bought there, but not to anyone else.
  assert.equal((await call("GET", "/vendor/messages/cus_unknown", vendor)).status, 404);
  const { customer } = await look((await delivered(1)).id);
  const sam = (await ok("GET", `/vendor/messages/${customer.id}`, vendor)).talk;
  assert.deepEqual([sam.name, sam.notes.length, typeof sam.order], ["Sam V.", 0, "number"]);

  await ok("POST", "/vendor/answers", vendor, { answers: ["Yes, it can.", "Yes, it can."] });
  assert.deepEqual((await ok("GET", "/vendor/messages", vendor)).answers, ["Yes, it can."]);
  // An admin in the shop can answer, and the log says so.
  await ok("POST", inShop(`messages/${customer.id}`), admin, { text: "Hello Sam" });
  assert.deepEqual((await log(shop.id))[0].slice(0, 2), ["shops.messages", shop.name]);
});

test("both sides hear about a new message at once, and nobody else does", async () => {
  const talk = `/storefront/messages/${shop.handle}`;
  const listen = async (path, headers) => {
    const closer = new AbortController();
    const res = await fetch(API + path, { headers, signal: closer.signal });
    let heard = "";
    (async () => {
      for await (const part of res.body) heard += Buffer.from(part).toString();
    })().catch(() => {});
    return { status: res.status, news: () => heard.split("data: new").length - 1, close: () => closer.abort() };
  };
  const lines = await Promise.all([
    listen("/storefront/live-messages", stranger),
    listen("/vendor/live-messages", vendor),
    listen(`/admin/shops/${shop.id}/live-messages`, admin),
    listen("/storefront/live-messages", buyer),
  ]);
  assert.deepEqual(lines.map((l) => l.status), [200, 200, 200, 200]);
  await ok("POST", talk, stranger, { text: "Are you there?" });
  await new Promise((done) => setTimeout(done, 300));
  assert.deepEqual(lines.map((l) => l.news()), [1, 1, 1, 0]);
  for (const line of lines) line.close();
  assert.equal((await call("GET", "/storefront/live-messages")).status, 401);
  assert.equal((await call("GET", "/vendor/live-messages")).status, 401);
  // It works again after everyone left.
  const again = await listen("/vendor/live-messages", vendor);
  await ok("POST", talk, stranger, { text: "Hello?" });
  await new Promise((done) => setTimeout(done, 300));
  assert.equal(again.news(), 1);
  again.close();
});

test("two boxes from one parcel never promise more than was paid", async () => {
  const order = await delivered(2);
  const broken = { reason: "broken", note: "A chip" };
  const first = await start(order, broken);
  const second = await start(order, broken);
  assert.deepEqual([(await see(first)).post, (await see(second)).post], [20, 0]);
  // An admin gives something back by hand while the boxes travel.
  await ok("POST", `/admin/orders/${order.id}/refund`, admin, { amount: 30, reason: "Sorry", refunded: 0 });
  for (const id of [first, second]) {
    await ok("POST", `/vendor/boxes/${id}/here`, vendor);
    await ok("POST", `/vendor/boxes/${id}/settle`, vendor, { places: { [order.items[0].id]: "aside" } });
  }
  assert.equal((await look(order.id)).refunded, 150);
  const { goods, post } = await see(second);
  assert.deepEqual([goods, post], [35, 0]);
});
