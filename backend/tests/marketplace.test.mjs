import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { before, test } from "node:test";

// Proves the marketplace basics against a running backend. Every run makes its own shops and products.
const API = process.env.API_URL ?? "http://localhost:9000";
const run = Date.now().toString(36);
const password = "test-only-password";
const country = "us";
const currency_code = "usd";

async function call(method, path, headers = {}, body) {
  const res = await fetch(API + path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
async function ok(...args) {
  const { status, data } = await call(...args);
  assert.ok(status < 300, `${args[0]} ${args[1]}: ${status} ${JSON.stringify(data)}`);
  return data;
}
const bearer = (token) => ({ authorization: `Bearer ${token}` });
const medusa = (...args) =>
  execFileSync("npx", ["medusa", ...args], { encoding: "utf8", stdio: "pipe" });
const payouts = (...args) =>
  JSON.parse(medusa("exec", "./tests/payouts.ts", ...args).match(/RESULT (.*)/)[1]);

let admin;
let store;
let channel;
let region;

async function register(actor, email) {
  const { token } = await ok("POST", `/auth/${actor}/emailpass/register`, {}, { email, password });
  return bearer(token);
}
async function signIn(actor, email) {
  const { token } = await ok("POST", `/auth/${actor}/emailpass`, {}, { email, password });
  return bearer(token);
}

/** A vendor signs up. The shop waits for the admin. */
async function signUpVendor(name) {
  const email = `${name}-${run}@example.com`;
  const fresh = await register("member", email);
  const { seller } = await ok("POST", "/vendor/sellers", fresh, {
    name: `${name} ${run}`,
    email,
    member_email: email,
    currency_code,
  });
  const headers = { ...(await signIn("member", email)), "x-seller-id": seller.id };
  return { seller, headers, email };
}

/** An approved vendor sets up delivery and puts one product on sale. */
async function stockShop({ headers }, name, price, delivery) {
  const tag = `${name}-${run}`;
  const post = (path, body) => ok("POST", path, headers, body);
  const { stock_location: place } = await post("/vendor/stock-locations", { name: tag });
  await post(`/vendor/stock-locations/${place.id}/fulfillment-sets`, { name: tag, type: "shipping" });
  const { stock_location } = await ok(
    "GET",
    `/vendor/stock-locations/${place.id}?fields=*fulfillment_sets`,
    headers,
  );
  const { fulfillment_set } = await post(
    `/vendor/fulfillment-sets/${stock_location.fulfillment_sets[0].id}/service-zones`,
    { name: tag, geo_zones: [{ type: "country", country_code: country }] },
  );
  const { shipping_profile } = await ok("POST", "/admin/shipping-profiles", admin, {
    name: tag,
    type: "default",
  });
  await post(`/vendor/stock-locations/${place.id}/fulfillment-providers`, { add: ["manual_manual"] });
  await post(`/vendor/stock-locations/${place.id}/sales-channels`, { add: [channel.id] });
  await post("/vendor/shipping-options", {
    name: tag,
    service_zone_id: fulfillment_set.service_zones[0].id,
    shipping_profile_id: shipping_profile.id,
    provider_id: "manual_manual",
    price_type: "flat",
    type: { label: "Standard", description: "Standard", code: "standard" },
    prices: [{ currency_code, amount: delivery }],
    rules: [{ attribute: "enabled_in_store", value: "true", operator: "eq" }],
  });
  const { product } = await post("/vendor/products", {
    status: "published",
    title: tag,
    variants: [{ title: "Default", sku: `V-${tag}` }],
  });
  await post(`/vendor/sales-channels/${channel.id}/products`, { add: [product.id] });
  const { offer } = await post("/vendor/offers", {
    sku: `O-${tag}`,
    variant_id: product.variants[0].id,
    shipping_profile_id: shipping_profile.id,
    inventory_items: [
      {
        title: tag,
        required_quantity: 1,
        stock_levels: [{ location_id: place.id, stocked_quantity: 5 }],
      },
    ],
    prices: [{ amount: price, currency_code }],
  });
  return offer;
}

before(async () => {
  const email = `admin-${run}@example.com`;
  medusa("user", "-e", email, "-p", password);
  admin = await signIn("user", email);
  ({ sales_channel: channel } = await ok("POST", "/admin/sales-channels", admin, { name: run }));
  const { api_key } = await ok("POST", "/admin/api-keys", admin, { title: run, type: "publishable" });
  await ok("POST", `/admin/api-keys/${api_key.id}/sales-channels`, admin, { add: [channel.id] });
  store = { "x-publishable-api-key": api_key.token };
  const { regions } = await ok("GET", "/admin/regions?fields=*countries", admin);
  region =
    regions.find((r) => r.countries.some((c) => c.iso_2 === country)) ??
    (
      await ok("POST", "/admin/regions", admin, {
        name: "Test region",
        currency_code,
        countries: [country],
        payment_providers: ["pp_system_default"],
      })
    ).region;
  const { stores } = await ok("GET", "/admin/stores", admin);
  await ok("POST", `/admin/stores/${stores[0].id}`, admin, { default_region_id: region.id });
});

test("two vendors, one order, commission and a partial refund", async (t) => {
  let audio;
  let kiln;
  let orders;

  /** This run's shops, as a visitor sees them. */
  async function visibleShops() {
    const { sellers } = await ok("GET", "/store/sellers?limit=100", store);
    const ids = [audio, kiln].map(({ seller }) => seller.id);
    return sellers.filter((s) => ids.includes(s.id));
  }

  await t.test("a new shop waits until the admin approves it", async () => {
    audio = await signUpVendor("audio");
    kiln = await signUpVendor("kiln");
    assert.equal(audio.seller.status, "pending_approval");
    assert.deepEqual(await visibleShops(), [], "a waiting shop must not be public");
    const early = await call("POST", "/vendor/products", audio.headers, {
      status: "published",
      title: `early ${run}`,
      variants: [{ title: "Default", sku: `early-${run}` }],
    });
    assert.equal(early.data.message, "This shop is waiting for approval.");
    const profile = await ok("GET", `/vendor/sellers/${audio.seller.id}`, audio.headers);
    assert.equal(profile.seller.status, "pending_approval");
    // Declined with a reason, still locked, then sent again.
    const mine = async () =>
      (await ok("GET", "/vendor/sellers", audio.headers)).seller_members[0].seller;
    const decline = `/admin/applications/${audio.seller.id}/decline`;
    assert.equal((await call("POST", decline, audio.headers, { reason: "x" })).status, 401);
    assert.equal((await call("POST", decline, admin, { reason: " " })).status, 400);
    await ok("POST", decline, admin, { reason: "Unclear photos" });
    assert.equal((await mine()).status_reason, "Unclear photos");
    assert.equal((await call("GET", "/vendor/products", audio.headers)).status, 403);
    await ok("POST", "/vendor/application", audio.headers);
    assert.equal((await mine()).status_reason, null);

    for (const { seller } of [audio, kiln]) {
      await ok("POST", `/admin/sellers/${seller.id}/approve`, admin, {});
      const { seller: now } = await ok("GET", `/admin/sellers/${seller.id}`, admin);
      assert.equal(now.status, "open");
    }
    assert.equal((await visibleShops()).length, 2);
  });

  await t.test("a vendor can't open a second shop", async () => {
    const again = await call("POST", "/vendor/sellers", audio.headers, {
      name: `second ${run}`,
      email: audio.email,
      currency_code,
    });
    assert.equal(again.data.message, "This account already has a shop.");

    // Two requests at the same moment, from an account without a shop yet.
    const email = `racer-${run}@example.com`;
    const fresh = await register("member", email);
    const open = (name, shopEmail = email) =>
      call("POST", "/vendor/sellers", fresh, {
        name: `${name} ${run}`,
        email: shopEmail,
        member_email: email,
        currency_code,
      });
    const other = await open("borrowed", `someone-else-${run}@example.com`);
    assert.equal(other.data.message, "A shop must use its owner's email.");
    const both = await Promise.all([open("left"), open("right")]);
    assert.equal(both.filter(({ status }) => status === 201).length, 1);
  });

  await t.test("one order across both shops, 10% commission each", async () => {
    await ok("POST", "/admin/commission-rates", admin, {
      name: run,
      code: run,
      type: "percentage",
      value: 10,
      is_enabled: true,
      rules: [audio, kiln].map(({ seller }) => ({ reference: "seller", reference_id: seller.id })),
    });
    const offers = [await stockShop(audio, "phones", 249, 6), await stockShop(kiln, "mug", 24, 8)];

    const email = `buyer-${run}@example.com`;
    const fresh = await register("customer", email);
    await ok("POST", "/store/customers", { ...store, ...fresh }, { email });
    const buyer = { ...store, ...(await signIn("customer", email)) };
    const address = {
      first_name: "Test",
      last_name: "Buyer",
      address_1: "1 Test Street",
      city: "New York",
      country_code: country,
      postal_code: "10001",
    };
    const { cart } = await ok("POST", "/store/carts", buyer, {
      region_id: region.id,
      sales_channel_id: channel.id,
      email,
      shipping_address: address,
      billing_address: address,
    });
    for (const offer of offers) {
      await ok("POST", `/store/carts/${cart.id}/line-items`, buyer, { offer_id: offer.id, quantity: 1 });
    }
    const { shipping_options } = await ok("GET", `/store/shipping-options?cart_id=${cart.id}`, buyer);
    for (const option of Object.values(shipping_options).flat()) {
      await ok("POST", `/store/carts/${cart.id}/shipping-methods`, buyer, { option_id: option.id });
    }
    const { payment_collection } = await ok("POST", "/store/payment-collections", buyer, { cart_id: cart.id });
    assert.equal(payment_collection.amount, 249 + 6 + 24 + 8);
    await ok("POST", `/store/payment-collections/${payment_collection.id}/payment-sessions`, buyer, {
      provider_id: "pp_system_default",
    });
    const done = await ok("POST", `/store/carts/${cart.id}/complete`, buyer, {});
    assert.equal(done.type, "order_group");

    const read = async ({ headers }) => (await ok("GET", "/vendor/orders?fields=id,total", headers)).orders;
    const [a, k] = [await read(audio), await read(kiln)];
    assert.equal(a.length, 1);
    assert.equal(k.length, 1);
    orders = [a[0], k[0]];
    assert.deepEqual(orders.map((o) => o.total), [255, 32]);
    const spy = await call("GET", `/vendor/orders/${k[0].id}`, audio.headers);
    assert.ok(spy.status >= 400, "a vendor must not see another shop's order");
  });

  await t.test("each vendor is paid their total minus commission", async () => {
    payouts("account", audio.seller.id, kiln.seller.id);
    for (const { id } of orders) {
      const { order } = await ok("GET", `/admin/orders/${id}?fields=*payment_collections.payments`, admin);
      const payment = order.payment_collections[0].payments[0];
      if (!payment.captured_at) await ok("POST", `/admin/payments/${payment.id}/capture`, admin, {});
    }
    const { payouts: made } = payouts("pay", ...orders.map((o) => o.id));
    assert.ok(made.every((p) => p.status === "paid"));
    const byOrder = Object.fromEntries(made.map((p) => [p.order_id, p.amount]));
    assert.deepEqual(orders.map((o) => byOrder[o.id]), [255 - 24.9, 32 - 2.4]);
  });

  await t.test("a partial refund touches one shop only", async () => {
    const { order } = await ok("GET", `/admin/orders/${orders[0].id}?fields=*payment_collections.payments`, admin);
    const payment = order.payment_collections[0].payments[0];
    await ok("POST", `/admin/payments/${payment.id}/refund`, admin, { amount: 51 });
    const { reversals } = payouts("reverse", ...orders.map((o) => o.id));
    assert.equal(reversals.length, 1);
    // The market gives back its commission on the refunded fifth: 51 - 24.9 / 5.
    assert.equal(Math.round(reversals[0].amount * 100), 4602);
    const { orders: k } = await ok("GET", "/vendor/orders?fields=id,total,payment_status", kiln.headers);
    assert.equal(k[0].total, 32);
  });

  await t.test("a random order stays the same while a visitor asks for more", async () => {
    const mix = async (seed, limit, offset = 0) =>
      (await ok("GET", `/storefront/products?sort=mix&seed=${seed}&limit=${limit}&offset=${offset}`))
        .products.map((p) => p.id);
    const all = await mix("a", 200);
    assert.ok(all.length > 1);
    const half = Math.ceil(all.length / 2);
    assert.deepEqual([...(await mix("a", half)), ...(await mix("a", half, half))], all);
    const others = await Promise.all([..."bcdefghijk"].map((seed) => mix(seed, 200)));
    assert.ok(others.some((o) => o.join() !== all.join()), "another seed gives another order");
    for (const other of others) assert.deepEqual([...other].sort(), [...all].sort());
  });

  await t.test("the catalogue shows a product once, with its best offer", async () => {
    const list = async (query) =>
      (await ok("GET", `/storefront/products?${query}`)).products;
    const title = `phones-${run}`;
    const [mine] = await list(`q=${title}`);
    assert.equal(mine.title, title);
    assert.equal(mine.price, 249);

    // The second shop sells the same thing, cheaper but used.
    const { offer } = await ok("GET", `/store/offers/${mine.id}`, store);
    const { offers } = await ok("GET", "/vendor/offers", kiln.headers);
    const { stock_locations } = await ok("GET", "/vendor/stock-locations", kiln.headers);
    const { offer_conditions } = await ok("GET", "/admin/offer-conditions", admin);
    const resell = (sku, amount, condition_id) =>
      ok("POST", "/vendor/offers", kiln.headers, {
        sku: `${sku}-${run}`,
        condition_id,
        variant_id: offer.variant_id,
        shipping_profile_id: offers[0].shipping_profile_id,
        inventory_items: [
          {
            title: sku,
            required_quantity: 1,
            stock_levels: [{ location_id: stock_locations[0].id, stocked_quantity: 1 }],
          },
        ],
        prices: [{ amount, currency_code }],
      });
    await resell("used", 100, offer_conditions.find((c) => c.code === "used").id);
    let found = await list(`q=${title}`);
    assert.deepEqual(found.map((p) => p.price), [249], "new goes before used");
    await resell("new", 240);
    found = await list(`q=${title}`);
    assert.deepEqual(found.map((p) => p.price), [240]);
    assert.deepEqual(await list(`q=${title}&max=200`), []);
    assert.equal((await list(`q=${title}&shop=${audio.seller.handle}`))[0].price, 249);

    const page = await ok("GET", `/storefront/products/${mine.handle}`);
    assert.deepEqual(page.offers.map((o) => o.price), [100, 240, 249]);
    assert.equal(page.sellers.length, 2);

    // A paused shop disappears at once.
    await ok("POST", `/admin/sellers/${kiln.seller.id}/suspend`, admin, { reason: "Test" });
    assert.equal((await list(`q=${title}`))[0].price, 249);
  });

  await t.test("only a customer can ask a shop something", async () => {
    const body = { shop: audio.seller.id, text: "Can I pick it up?" };
    assert.equal((await call("POST", "/storefront/questions", {}, body)).status, 401);
    assert.equal((await call("POST", "/storefront/questions", audio.headers, body)).status, 401);
  });
});

test("a vendor's photo comes back as it was uploaded", async () => {
  const { seller, headers } = await signUpVendor("photos");
  await ok("POST", `/admin/sellers/${seller.id}/approve`, admin, {});
  const photo = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  const form = new FormData();
  form.append("files", new Blob([photo], { type: "image/png" }), "blue cup.png");
  const upload = await fetch(`${API}/vendor/uploads`, { method: "POST", headers, body: form });
  const { files } = await upload.json();
  const name = files[0].url.split("/media/")[1];
  const answer = await fetch(`${API}/photos/${name}`);
  assert.equal(answer.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await answer.arrayBuffer()), photo);
  assert.equal((await fetch(`${API}/photos/none.png`)).status, 404);
  assert.equal((await fetch(`${API}/photos/..%2Fpackage.json`)).status, 404);
});
