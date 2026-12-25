import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { before, test } from "node:test";

// Proves what a vendor can do with their own products, and what they can't do with anyone else's.
const API = process.env.API_URL ?? "http://localhost:9000";
// The other tests run at the same time, so their names must differ.
const run = `g${Date.now().toString(36)}`;
const password = "test-only-password";
const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

async function call(method, path, headers = {}, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { ...(!isForm && { "content-type": "application/json" }), ...headers },
    body: isForm ? body : body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
async function ok(...args) {
  const { status, data } = await call(...args);
  assert.ok(status < 300, `${args[0]} ${args[1]}: ${status} ${JSON.stringify(data)}`);
  return data;
}
async function refused(expected, ...args) {
  const { status, data } = await call(...args);
  assert.equal(status, expected, `${args[0]} ${args[1]}: ${status} ${JSON.stringify(data)}`);
  return data.message;
}
const bearer = (token) => ({ authorization: `Bearer ${token}` });
async function signIn(actor, email) {
  const { token } = await ok("POST", `/auth/${actor}/emailpass`, {}, { email, password });
  return bearer(token);
}

let admin;
let store;
let clay;
let audio;
let waiting;
let kitchen;
let sound;
let photo;

async function signUpVendor(name, isOpen = true) {
  const email = `${name}-goods-${run}@example.com`;
  const { token } = await ok("POST", "/auth/member/emailpass/register", {}, { email, password });
  const { seller } = await ok("POST", "/vendor/sellers", bearer(token), {
    name: `${name} goods ${run}`,
    email,
    member_email: email,
    currency_code: "ils",
  });
  if (isOpen) await ok("POST", `/admin/sellers/${seller.id}/approve`, admin);
  return { seller, headers: { ...(await signIn("member", email)), "x-seller-id": seller.id } };
}
async function upload({ headers }) {
  const form = new FormData();
  form.append("files", new Blob([pixel], { type: "image/png" }), "mug.png");
  const { files } = await ok("POST", "/vendor/uploads", headers, form);
  return files[0].url;
}
const mug = (more) => ({
  name: `Mug ${run}`,
  about: "Thrown by hand.",
  price: 24.5,
  stock: 5,
  category: kitchen,
  photos: [photo],
  width: 9,
  height: 10,
  cutout: false,
  hidden: false,
  ...more,
});
const delivery = { fee: 6, packs: 2, arrives: 4 };
const goodsOf = async ({ headers }) => ok("GET", "/vendor/goods", headers);
const add = async ({ headers }, more) =>
  (await ok("POST", "/vendor/goods", headers, mug(more))).goods;
const change = async ({ headers }, id, body) =>
  (await ok("POST", `/vendor/goods/${id}`, headers, body)).goods;
/** What a visitor finds in a shop, in the shop's order. */
const onShow = async ({ seller }) =>
  (await ok("GET", `/storefront/products?shop=${seller.handle}&limit=50`, store)).products;

before(async () => {
  const email = `admin-goods-${run}@example.com`;
  execFileSync("npx", ["medusa", "user", "-e", email, "-p", password], { stdio: "pipe" });
  admin = await signIn("user", email);
  const { api_keys } = await ok("GET", "/admin/api-keys?type=publishable", admin);
  store = { "x-publishable-api-key": api_keys.find((k) => !k.revoked_at).token };
  clay = await signUpVendor("clay");
  audio = await signUpVendor("audio");
  waiting = await signUpVendor("waiting", false);
  const { product_categories } = await ok("GET", "/store/product-categories", store);
  kitchen = product_categories.find((c) => c.name === "Kitchen").id;
  sound = product_categories.find((c) => c.name === "Sound").id;
  photo = await upload(clay);
});

test("the first product also sets up delivery, and can be bought", async () => {
  assert.deepEqual(await goodsOf(clay), { goods: [], delivery: null });
  assert.match(
    await refused(400, "POST", "/vendor/goods", clay.headers, mug()),
    /delivery costs/,
  );
  const goods = await add(clay, { delivery });
  assert.equal(goods.price, 24.5);
  assert.equal(goods.stock, 5);
  assert.equal(goods.category, kitchen);
  assert.deepEqual(goods.photos, [photo]);
  assert.equal(goods.borrowed, false);
  assert.deepEqual((await goodsOf(clay)).delivery, delivery);

  // Only someone with an account can buy.
  const email = `buyer-${run}@example.com`;
  const { token } = await ok("POST", "/auth/customer/emailpass/register", {}, { email, password });
  await ok("POST", "/store/customers", { ...store, ...bearer(token) }, { email });
  const buyer = { ...store, ...(await signIn("customer", email)) };
  const { regions } = await ok("GET", "/store/regions", buyer);
  const { cart } = await ok("POST", "/store/carts", buyer, {
    region_id: regions[0].id,
    email,
    metadata: { method: "card" },
    shipping_address: {
      first_name: "Test", last_name: "Buyer", address_1: "1 Test Street",
      city: "Test", postal_code: "10001", country_code: regions[0].countries[0].iso_2,
    },
  });
  await ok("POST", `/store/carts/${cart.id}/line-items`, buyer, { offer_id: goods.id, quantity: 2 });
  const { shipping_options } = await ok("GET", `/store/shipping-options?cart_id=${cart.id}`, buyer);
  const [option] = Array.isArray(shipping_options)
    ? shipping_options
    : Object.values(shipping_options).flat();
  assert.equal(option.amount, 6);
  await ok("POST", `/store/carts/${cart.id}/shipping-methods`, buyer, { option_id: option.id });
  const { payment_collection } = await ok("POST", "/store/payment-collections", buyer, { cart_id: cart.id });
  await ok("POST", `/store/payment-collections/${payment_collection.id}/payment-sessions`, buyer, {
    provider_id: "pp_system_default",
  });
  await ok("POST", `/store/carts/${cart.id}/complete`, buyer);

  // Two are sold but not sent. The vendor counts what is left to sell.
  assert.equal((await goodsOf(clay)).goods[0].stock, 3);
  assert.equal((await change(clay, goods.id, { stock: 10 })).stock, 10);
});

/** The start of a 3D file, as much as the backend reads. */
function glb(description, version = 2) {
  const text = JSON.stringify(description);
  const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4));
  const head = Buffer.alloc(20);
  head.write("glTF", 0, "latin1");
  head.writeUInt32LE(version, 4);
  head.writeUInt32LE(20 + json.length, 8);
  head.writeUInt32LE(json.length, 12);
  head.write("JSON", 16, "latin1");
  return Buffer.concat([head, json]);
}
async function sendModel(headers, body, path = "/vendor/models") {
  const res = await fetch(API + path, {
    method: "POST",
    headers: { ...headers, "content-type": "model/gltf-binary" },
    body,
  });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}

test("a product can have a 3D file, but only one that every browser can show", async () => {
  const whole = { meshes: [{}], buffers: [{ byteLength: 4 }] };
  for (const [file, why] of [
    [Buffer.from("not a 3D file, but long enough to look at"), /ends in \.glb/],
    [glb(whole, 1), /ends in \.glb/],
    [glb({ meshes: [] }), /nothing to see/],
    [glb({ ...whole, images: [{ uri: "wood.png" }] }), /pictures that are not in it/],
    [glb({ ...whole, buffers: [{ uri: "https://example.com/a.bin" }] }), /not in it/],
    [glb({ ...whole, extensionsUsed: ["KHR_draco_mesh_compression"] }), /compressed/],
    [Buffer.alloc(4 * 1024 * 1024 + 1), /larger than 4 MB/],
  ]) {
    const answer = await sendModel(clay.headers, file);
    assert.equal(answer.status, 400);
    assert.match(answer.message, why);
  }
  assert.equal((await sendModel({}, glb(whole))).status, 401);
  assert.equal((await sendModel(waiting.headers, glb(whole))).status, 403);

  const { url } = await sendModel(clay.headers, glb(whole));
  assert.match(url, /\/media\/.+\.glb$/);
  const goods = await add(clay, { name: `Turning ${run}`, model: url });
  assert.equal(goods.model, url);
  const find = async () =>
    (await ok("GET", `/storefront/products/${goods.handle}`, store)).product.metadata;
  assert.equal((await find()).model, url);

  // Other changes leave it alone, and an address elsewhere is refused.
  assert.equal((await change(clay, goods.id, { about: "New words." })).model, url);
  for (const model of ["https://example.com/a.glb", photo]) {
    await refused(400, "POST", `/vendor/goods/${goods.id}`, clay.headers, { model });
  }
  await refused(400, "POST", `/vendor/goods/${goods.id}`, clay.headers, { photos: [url] });
  assert.equal((await change(clay, goods.id, { model: null })).model, null);
  assert.equal((await find())?.model, undefined);
  await ok("DELETE", `/vendor/goods/${goods.id}`, clay.headers);

  // An admin does the same inside the shop.
  const inside = await sendModel(admin, glb(whole), `/admin/shops/${clay.seller.id}/models`);
  assert.equal(inside.status, 201);
});

test("delivery can be changed, and is not set up twice", async () => {
  await add(clay, { name: `Bowl ${run}`, delivery: { fee: 8, packs: 1, arrives: 3 } });
  assert.deepEqual((await goodsOf(clay)).delivery, { fee: 8, packs: 1, arrives: 3 });
  await ok("POST", "/vendor/goods/delivery", clay.headers, { fee: 0, packs: 1, arrives: 3 });
  const { shipping_options } = await ok(
    "GET", "/vendor/shipping-options?fields=*prices", clay.headers,
  );
  assert.equal(shipping_options.length, 1);
  assert.deepEqual(shipping_options[0].prices.map((p) => p.amount), [0]);
  const { stock_locations } = await ok("GET", "/vendor/stock-locations", clay.headers);
  assert.equal(stock_locations.length, 1);
});

test("price, words, photos and size change, and customers see it", async () => {
  const second = await upload(clay);
  const { id } = await add(clay, { name: `Vase ${run}` });
  const changed = await change(clay, id, {
    name: `Tall vase ${run}`, about: "For one branch.", price: 40, category: sound,
    photos: [second, photo], width: null, height: 31,
  });
  assert.equal(changed.name, `Tall vase ${run}`);
  assert.equal(changed.price, 40);
  assert.equal(changed.category, sound);
  assert.deepEqual(changed.photos, [second, photo]);
  assert.equal(changed.width, null);
  assert.equal(changed.height, 31);
  const shown = (await onShow(clay)).find((p) => p.id === id);
  assert.equal(shown.price, 40);
  assert.equal(shown.thumbnail, second);
  const { goods } = await goodsOf(clay);
  assert.deepEqual(goods.find((g) => g.id === id), changed);
});

test("a caption is shown to customers, can be found and can be taken away", async () => {
  const caption = `Holds one stem ${run}`;
  const { id, handle, caption: none } = await add(clay, { name: `Bud vase ${run}` });
  assert.equal(none, "");
  assert.equal((await change(clay, id, { caption })).caption, caption);
  // Another change leaves the caption alone.
  assert.equal((await change(clay, id, { price: 12 })).caption, caption);
  const { product } = await ok("GET", `/storefront/products/${handle}`, store);
  assert.equal(product.subtitle, caption);
  const query = new URLSearchParams({ q: caption });
  const { products } = await ok("GET", `/storefront/products?${query}`, store);
  assert.deepEqual(products.map((p) => [p.id, p.subtitle]), [[id, caption]]);
  await refused(400, "POST", `/vendor/goods/${id}`, clay.headers, { caption: "x".repeat(91) });
  assert.equal((await change(clay, id, { caption: "" })).caption, "");
});

test("two products can have the same name, in any alphabet", async () => {
  const [a, b] = [await add(clay, { name: "كوب" }), await add(clay, { name: "كوب" })];
  assert.notEqual(a.handle, b.handle);
  for (const { id } of [a, b]) await ok("DELETE", `/vendor/goods/${id}`, clay.headers);
});

test("a hidden product can't be seen or bought until it is shown", async () => {
  const { id, hidden, handle } = await add(clay, { name: `Secret ${run}`, hidden: true });
  assert.equal(hidden, true);
  const isShown = async () => (await onShow(clay)).some((p) => p.id === id);
  assert.equal(await isShown(), false);
  await refused(404, "GET", `/storefront/products/${handle}`, store);
  const { regions } = await ok("GET", "/store/regions", store);
  const { cart } = await ok("POST", "/store/carts", store, { region_id: regions[0].id });
  const { status } = await call("POST", `/store/carts/${cart.id}/line-items`, store, { offer_id: id, quantity: 1 });
  assert.ok(status >= 400 && status < 500, String(status));
  await change(clay, id, { hidden: false });
  assert.equal(await isShown(), true);
  await change(clay, id, { hidden: true });
  assert.equal(await isShown(), false);
});

test("what is deleted can come back, until the next thing is deleted", async () => {
  const { id } = await add(clay, { name: `Plate ${run}` });
  const other = await add(clay, { name: `Cup ${run}`, hidden: true });
  const has = async (wanted) => (await goodsOf(clay)).goods.find((g) => g.id === wanted);

  assert.deepEqual(await ok("DELETE", `/vendor/goods/${id}`, clay.headers), { can_return: true });
  assert.equal(await has(id), undefined);
  assert.ok(!(await onShow(clay)).some((p) => p.id === id));
  await refused(404, "POST", `/vendor/goods/${id}`, clay.headers, { price: 1 });
  await ok("POST", `/vendor/goods/${id}/restore`, clay.headers);
  assert.equal((await has(id)).hidden, false);

  // A hidden one comes back hidden.
  await ok("DELETE", `/vendor/goods/${other.id}`, clay.headers);
  await ok("POST", `/vendor/goods/${other.id}/restore`, clay.headers);
  assert.equal((await has(other.id)).hidden, true);

  await ok("DELETE", `/vendor/goods/${id}`, clay.headers);
  await ok("DELETE", `/vendor/goods/${other.id}`, clay.headers);
  await refused(404, "POST", `/vendor/goods/${id}/restore`, clay.headers);
});

test("the vendor puts the products in order", async () => {
  const before = (await goodsOf(clay)).goods.map((g) => g.id);
  const turned = [...before].reverse();
  await ok("POST", "/vendor/goods/order", clay.headers, { ids: turned });
  assert.deepEqual((await goodsOf(clay)).goods.map((g) => g.id), turned);
  const seen = (await onShow(clay)).map((p) => p.id);
  assert.deepEqual(seen, turned.filter((id) => seen.includes(id)));
  const { id } = await add(clay, { name: `Last ${run}` });
  assert.equal((await goodsOf(clay)).goods.at(-1).id, id);
});

test("a shop can't touch another shop's products", async () => {
  const [mine] = (await goodsOf(clay)).goods;
  assert.deepEqual((await goodsOf(audio)).goods, []);
  await refused(404, "POST", `/vendor/goods/${mine.id}`, audio.headers, { price: 1 });
  await refused(404, "DELETE", `/vendor/goods/${mine.id}`, audio.headers);
  await refused(404, "POST", `/vendor/goods/${mine.id}/restore`, audio.headers);
  await ok("POST", "/vendor/goods/order", audio.headers, { ids: [mine.id] });
  // Someone else's shop in the header.
  await refused(403, "GET", "/vendor/goods", { ...audio.headers, "x-seller-id": clay.seller.id });
  const after = (await goodsOf(clay)).goods;
  assert.deepEqual(after.find((g) => g.id === mine.id), mine);
});

test("a shop that sells another shop's product can't rename, hide or delete it", async () => {
  await add(audio, { name: `Speaker ${run}`, category: sound, photos: [await upload(audio)], delivery });
  const mine = (await goodsOf(clay)).goods.find((g) => !g.hidden);
  const { products } = await ok("GET", `/admin/products?handle=${mine.handle}&fields=*variants`, admin);
  const { shipping_options } = await ok("GET", "/vendor/shipping-options", audio.headers);
  const { stock_locations } = await ok("GET", "/vendor/stock-locations", audio.headers);
  const { offer } = await ok("POST", "/vendor/offers", audio.headers, {
    sku: `borrowed-${run}`,
    variant_id: products[0].variants[0].id,
    shipping_profile_id: shipping_options[0].shipping_profile_id,
    inventory_items: [
      { title: "Borrowed", required_quantity: 1, stock_levels: [{ location_id: stock_locations[0].id, stocked_quantity: 1 }] },
    ],
    prices: [{ amount: 20, currency_code: "ils" }],
  });
  const borrowed = (await goodsOf(audio)).goods.find((g) => g.id === offer.id);
  assert.equal(borrowed.borrowed, true);
  await refused(400, "POST", `/vendor/goods/${offer.id}`, audio.headers, { name: "Mine now" });
  await refused(400, "POST", `/vendor/goods/${offer.id}`, audio.headers, { hidden: true });
  await refused(400, "POST", `/vendor/goods/${mine.id}`, clay.headers, { hidden: true });
  assert.equal((await change(audio, offer.id, { price: 21, stock: 4 })).stock, 4);
  assert.deepEqual(await ok("DELETE", `/vendor/goods/${offer.id}`, audio.headers), { can_return: false });
  const after = (await goodsOf(clay)).goods.find((g) => g.id === mine.id);
  assert.deepEqual(after, mine);
});

test("wrong input and shops that wait are refused", async () => {
  const wrong = [
    { price: 0 }, { price: -1 }, { price: 1.999 }, { stock: -1 }, { stock: 1.5 }, { name: "  " },
    { photos: [] }, { photos: Array(9).fill(photo) }, { photos: ["https://example.com/x.png"] },
    { category: "nothing" }, { seller_id: audio.seller.id },
  ];
  for (const more of wrong) await refused(400, "POST", "/vendor/goods", clay.headers, mug(more));
  await refused(403, "GET", "/vendor/goods", waiting.headers);
  await refused(403, "POST", "/vendor/goods", waiting.headers, mug({ delivery }));
  await refused(401, "GET", "/vendor/goods");
});
