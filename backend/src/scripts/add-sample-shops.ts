import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createRegionsWorkflow,
  createShippingProfilesWorkflow,
  deleteProductsWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
  updateStoresWorkflow,
  uploadFilesWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  approveSellerWorkflow,
  deleteOffersWorkflow,
  updateOffersWorkflow,
  updateSellersWorkflow,
} from "@mercurjs/core/workflows";
import captions from "../../sample/captions.json";
import moreShops from "../../sample/more-shops.json";
import plantsStore from "../../sample/plants-store.json";
import firstShops from "../../sample/shops.json";
import { COUNTRY, CURRENCY as currency_code } from "../lib/money";

type Item = {
  title: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  /** A photo, or a picture without a background. */
  photo?: string;
  picture?: string;
  /** In place of one picture. */
  finishes?: { name: keyof typeof finishes; picture: string }[];
  /** In centimetres. */
  width?: number;
  height?: number;
  /** A 3D file, for the product page. */
  model?: string;
  /** Titles of spare parts from the same shop. */
  parts?: string[];
  /** Without this, it is new. */
  condition?: string;
};

/** Something that another shop in the list made. */
type Resale = {
  title: string;
  price: number;
  stock: number;
  condition?: string;
  /** Without this, every finish. */
  finishes?: string[];
};

type Shop = Omit<(typeof firstShops)[number], "products" | "alsoSells"> & {
  products: Item[];
  alsoSells?: Resale[];
};

/** The colour of the product itself, and one that it looks good in front of. */
const finishes = {
  Yellow: { color: "#f0a400", backdrop: "#ffce1f" },
  Petrol: { color: "#0a5f66", backdrop: "#0a454b" },
  Chalk: { color: "#dfe3e8", backdrop: "#d6dadd" },
};

const api = "http://localhost:9000";
const customer = { first_name: "Sam", email: "customer@customer.com" };
/** Raise this when the sample products get something new. Older ones are then replaced. */
const VERSION = 2;

/** The first shops with their extra products, and then the new shops. */
function allShops(): Shop[] {
  const shops = structuredClone(firstShops) as Shop[];
  for (const more of moreShops as (Partial<Shop> & Pick<Shop, "products">)[]) {
    const shop = shops.find((s) => s.name === more.name);
    if (shop) shop.products.push(...more.products);
    else shops.push(more as Shop);
  }
  return shops;
}

/**
 * Adds approved vendors with products and pictures.
 * `dev sample` runs it on your own computer, with the passwords from the files. With "few" it adds only the first shops, which the browser tests count on.
 * `live.mjs` runs it online with "live", once. Everyone can read the files, so there all accounts get SAMPLE_PASSWORD from the settings. It also adds Plants Store and the customer, which your own computer already has.
 */
export default async function addSampleShops({ container, args }: ExecArgs) {
  const isLive = args.includes("live");
  const { hostname } = new URL(process.env.SITE_URL!);
  if (
    !isLive &&
    (process.env.NODE_ENV === "production" || hostname !== "localhost")
  ) {
    throw new Error("The sample shops are only for your own computer.");
  }
  await addRegion(container);
  let all = args.includes("few") ? (firstShops as Shop[]) : allShops();
  if (isLive) {
    const password = livePassword(all);
    const plants = {
      ...plantsStore,
      email: process.env.PLANTS_STORE_EMAIL || "plants@example.com",
    } as unknown as Shop;
    all = [...all, plants].map((shop) => ({ ...shop, password }));
    await addCustomer(container, password);
  }
  const opened: Opened[] = [];
  for (const shop of all) opened.push(await openShop(container, shop));
  // The makers come first. The other shops sell what is already there.
  for (const [i, shop] of all.entries())
    await addProducts(container, shop, opened[i]);
  for (const [i, shop] of all.entries())
    await addResales(container, shop, all, opened[i]);
  for (const [i, shop] of all.entries())
    await keepOrder(container, shop, opened[i]);
  await addCaptions(container);
}

function livePassword(shops: Shop[]) {
  const password = process.env.SAMPLE_PASSWORD ?? "";
  const isPublic = shops.some((shop) => shop.password === password);
  if (password.length < 8 || isPublic) {
    throw new Error(
      "SAMPLE_PASSWORD needs at least 8 characters, and can't be a password from the sample files.",
    );
  }
  return password;
}

/** Signs up like any other customer. */
async function addCustomer(container: Container, password: string) {
  const { email } = customer;
  const [there] = await find(container, "customer", ["id"], {
    email,
    has_account: true,
  });
  if (there) return;
  const [key] = await find(container, "api_key", ["token"], {
    type: "publishable",
  });
  const post = async (url: string, body: unknown, token?: string) => {
    const response = await fetch(api + url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-publishable-api-key": key.token,
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(`${url}: ${data.message}`);
    return data;
  };
  const account = { email, password };
  const url = "/auth/customer/emailpass";
  const { token } = await post(`${url}/register`, account).catch(() =>
    post(url, account),
  );
  await post("/store/customers", customer, token);
}

type Container = ExecArgs["container"];
type Send = (url: string, body?: unknown, method?: string) => Promise<any>;
type Opened = {
  id: string;
  handle: string;
  send: Send;
  /** Where the goods are, and how they travel. */
  location: string;
  profile: string;
  channel: string;
};

/** A shop can only use a currency that the market sells in. */
async function addRegion(container: Container) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id"],
  });
  if (regions.length) return;
  const { result } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "Sample region",
          currency_code,
          countries: [COUNTRY.code],
          payment_providers: ["pp_system_default"],
        },
      ],
    },
  });
  await updateStoresWorkflow(container).run({
    input: { selector: {}, update: { default_region_id: result[0].id } },
  });
}

const find = async (
  container: Container,
  entity: string,
  fields: string[],
  filters: Record<string, unknown> = {},
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({ entity, fields, filters } as Parameters<
    typeof query.graph
  >[0]);
  return data as any[];
};

/** Signs up, gets approved and sets up delivery. A shop that is already there only gets what it misses. */
async function openShop(container: Container, shop: Shop): Promise<Opened> {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER);
  const { email, password, name, about, delivery } = shop;
  const { awning, sells, packs, arrives, returns } = shop;
  // The site shows these. Checkout uses the delivery option below.
  const metadata = { awning, sells, packs, arrives, delivery, returns };

  let headers: Record<string, string> = {};
  const send: Send = async (url, body, method = "POST") => {
    const isForm = body instanceof FormData;
    const response = await fetch(api + url, {
      method,
      headers: isForm
        ? headers
        : { ...headers, "content-type": "application/json" },
      body: isForm ? body : body && JSON.stringify(body),
    } as RequestInit);
    const data = await response.json();
    if (!response.ok) throw new Error(`${url}: ${data.message}`);
    return data;
  };
  const signIn = async (action = "") => {
    const url = `/auth/member/emailpass${action}`;
    const { token } = await send(url, { email, password });
    headers = { ...headers, authorization: `Bearer ${token}` };
  };

  let [seller] = await find(container, "seller", ["id", "handle"], { email });
  if (seller) {
    await updateSellersWorkflow(container).run({
      input: { selector: { id: seller.id }, update: { metadata } },
    });
  } else {
    // The vendor signs up like any other, and is approved at once.
    await signIn("/register").catch(() => signIn());
    ({ seller } = await send("/vendor/sellers", {
      name,
      email,
      member_email: email,
      description: about,
      currency_code,
      metadata,
    }));
    await approveSellerWorkflow(container).run({
      input: { seller_id: seller.id },
    });
  }
  await signIn();
  headers["x-seller-id"] = seller.id;

  const [channel] = await find(container, "sales_channel", ["id"]);
  const parcels = `${name} parcels`;
  let [profile] = await find(container, "shipping_profile", ["id"], {
    name: parcels,
  });
  if (!profile) {
    const { result } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: parcels, type: "default" }] },
    });
    profile = result[0];
  }
  const { stock_locations } = await send(
    "/vendor/stock-locations",
    undefined,
    "GET",
  );
  const location =
    stock_locations[0]?.id ??
    (await addDelivery(send, name, channel.id, profile.id, delivery));

  log.info(
    `${name} is open: ${process.env.SITE_URL}/shops/${seller.handle}. Sign in as ${email}.`,
  );
  return {
    id: seller.id,
    handle: seller.handle,
    send,
    location,
    profile: profile.id,
    channel: channel.id,
  };
}

async function addDelivery(
  send: Send,
  name: string,
  channel: string,
  profile: string,
  price: number,
): Promise<string> {
  const { stock_location } = await send("/vendor/stock-locations", {
    name: `${name} workshop`,
  });
  const place = `/vendor/stock-locations/${stock_location.id}`;
  await send(`${place}/fulfillment-sets`, {
    name: `${name} delivery`,
    type: "shipping",
  });
  const { stock_location: full } = await send(
    `${place}?fields=*fulfillment_sets`,
    undefined,
    "GET",
  );
  const { fulfillment_set } = await send(
    `/vendor/fulfillment-sets/${full.fulfillment_sets[0].id}/service-zones`,
    {
      name: `${name} zone`,
      geo_zones: [{ type: "country", country_code: COUNTRY.code }],
    },
  );
  await send(`${place}/fulfillment-providers`, { add: ["manual_manual"] });
  await send(`${place}/sales-channels`, { add: [channel] });
  await send("/vendor/shipping-options", {
    name: "Delivery",
    service_zone_id: fulfillment_set.service_zones[0].id,
    shipping_profile_id: profile,
    provider_id: "manual_manual",
    price_type: "flat",
    type: { label: "Delivery", description: "By parcel", code: "delivery" },
    prices: [{ currency_code, amount: price }],
    rules: [{ attribute: "enabled_in_store", value: "true", operator: "eq" }],
  });
  return stock_location.id;
}

/** This shop's sample with this title. A sample without any offer is left over from a run that stopped halfway. Other shops' products are never touched. */
async function findProduct(
  container: Container,
  title: string,
  { id: by, handle }: Opened,
) {
  const products = await find(
    container,
    "product",
    ["id", "handle", "metadata", "variants.sku"],
    { title },
  );
  for (const product of products) {
    const offers = await find(container, "offer", ["seller_id"], {
      product_id: product.id,
    });
    const isMine = offers.some((o) => o.seller_id === by);
    const isLeftOver =
      !offers.length &&
      product.variants.some((v: { sku?: string }) =>
        v.sku?.startsWith(`${handle}-`),
      );
    if (isMine || isLeftOver)
      return { ...product, isOnSale: offers.length > 0 };
  }
}

async function addProducts(container: Container, shop: Shop, opened: Opened) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER);
  const { send } = opened;
  const made = new Map<string, string>();
  // Backwards, so spare parts are there before the product they belong to.
  const items = [...shop.products.entries()].reverse();
  const known = await Promise.all(
    items.map(([, { title }]) => findProduct(container, title, opened)),
  );
  for (const [n, [i, item]] of items.entries()) {
    const old = known[n];
    if (old?.isOnSale && old.metadata?.sample === VERSION) {
      made.set(item.title, old.handle);
      continue;
    }
    if (old) await removeProduct(container, old.id);

    const pictures = item.finishes?.map((f) => f.picture) ?? [
      item.photo ?? item.picture!,
    ];
    const urls = await Promise.all(
      pictures.map((file) => uploadPicture(send, file, !!item.photo)),
    );
    const [category] = await find(container, "product_category", ["id"], {
      name: item.category,
    });
    const sku = `${opened.handle}-${i + 1}`;
    // Two shops can sell different things with the same name, and each needs its own address.
    const sameName = await find(container, "product", ["id"], {
      title: item.title,
    });
    const { product } = await send("/vendor/products", {
      status: "published",
      title: item.title,
      handle: sameName.length
        ? `${item.title} ${opened.handle}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
        : undefined,
      description: item.description,
      thumbnail: urls[0],
      images: urls.map((url) => ({ url })),
      categories: category && [{ id: category.id }],
      ...(item.finishes
        ? {
            attributes: [
              {
                title: "Finish",
                type: "multi_select",
                is_variant_axis: true,
                values: item.finishes.map((f) => f.name),
              },
            ],
            variants: item.finishes.map(({ name }, rank) => ({
              title: name,
              variant_rank: rank,
              sku: `${sku}-${name.toLowerCase()}`,
              options: { Finish: name },
              metadata: finishes[name],
            })),
          }
        : { variants: [{ title: "One size", sku }] }),
    });
    for (const [n, finish] of (item.finishes ?? []).entries()) {
      const variant = product.variants.find(
        (v: { title: string }) => v.title === finish.name,
      );
      await updateProductVariantsWorkflow(container).run({
        input: {
          selector: { id: variant.id },
          update: { thumbnail: urls[n] },
        },
      });
    }
    await send(`/vendor/sales-channels/${opened.channel}/products`, {
      add: [product.id],
    });
    await addOffers(container, opened, product.variants, item);
    // Last, because this marks the product as finished. After a stop halfway it is made again.
    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: product.id },
        update: {
          metadata: {
            sample: VERSION,
            model: item.model && (await uploadModel(container, item.model)),
            parts: item.parts?.map((title) => made.get(title)),
          },
        },
      },
    });
    made.set(item.title, product.handle);
    log.info(`Added ${item.title}`);
  }
}

async function addResales(
  container: Container,
  shop: Shop,
  all: Shop[],
  opened: Opened,
) {
  for (const resale of shop.alsoSells ?? []) {
    const item = all
      .flatMap((s) => s.products)
      .find((p) => p.title === resale.title)!;
    const products = await find(
      container,
      "product",
      ["id", "metadata", "variants.id", "variants.title"],
      { title: resale.title },
    );
    const product = products.find((p) => p.metadata?.sample)!;
    const [there] = await find(container, "offer", ["id"], {
      seller_id: opened.id,
      product_id: product.id,
    });
    if (there) continue;
    const { finishes: only } = resale;
    await addOffers(
      container,
      opened,
      product.variants.filter(
        (v: { title: string }) => !only || only.includes(v.title),
      ),
      { ...item, ...resale },
    );
  }
}

/** Without a place, the newest product stands first. This keeps the order of the files, also when products come in later. An order that the vendor chose stays. */
async function keepOrder(container: Container, shop: Shop, opened: Opened) {
  const titles = [...shop.products, ...(shop.alsoSells ?? [])].map(
    (p) => p.title,
  );
  const offers = await find(
    container,
    "offer",
    ["id", "metadata", "product_variant.product.title"],
    { seller_id: opened.id },
  );
  const loose = offers
    .map(({ id, metadata, product_variant }) => ({
      id,
      isPlaced: metadata?.place != null,
      place: titles.indexOf(product_variant?.product?.title),
    }))
    .filter((o) => !o.isPlaced && o.place >= 0);
  if (!loose.length) return;
  await updateOffersWorkflow(container).run({
    input: {
      offers: loose.map(({ id, place }) => ({ id, metadata: { place } })),
      updated_by: opened.id,
    },
  });
}

/** Gives products the captions from the file. One that the vendor wrote stays. The file also has captions for shops that aren't samples. */
async function addCaptions(container: Container) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER);
  let count = 0;
  for (const [name, texts] of Object.entries(captions)) {
    const sellers = await find(container, "seller", ["id"], { name });
    if (!sellers.length) continue;
    const offers = await find(
      container,
      "offer",
      ["product.id", "product.title", "product.subtitle"],
      { seller_id: sellers.map((s) => s.id) },
    );
    const products = new Map(offers.map(({ product }) => [product?.id, product]));
    for (const [id, product] of products) {
      const subtitle = (texts as Record<string, string>)[product?.title];
      if (!subtitle || product.subtitle) continue;
      await updateProductsWorkflow(container).run({
        input: { selector: { id }, update: { subtitle } },
      });
      count++;
    }
  }
  if (count) log.info(`Wrote ${count} captions.`);
}

/** Puts a product on sale in one shop, in each of its finishes. */
async function addOffers(
  container: Container,
  { send, location, profile, handle }: Opened,
  variants: { id: string; title: string }[],
  item: Omit<Item, "finishes">,
) {
  const [condition] = item.condition
    ? await find(container, "offer_condition", ["id"], { code: item.condition })
    : [];
  for (const variant of variants) {
    await send("/vendor/offers", {
      sku: `${handle}-${variant.id.slice(-8)}`,
      condition_id: condition?.id,
      // A picture without a background can stand on the shelf at its true size.
      metadata: item.photo
        ? undefined
        : { cutout: true, width: item.width, height: item.height },
      variant_id: variant.id,
      shipping_profile_id: profile,
      inventory_items: [
        {
          title: `${item.title}, ${variant.title}`,
          required_quantity: 1,
          stock_levels: [
            { location_id: location, stocked_quantity: item.stock },
          ],
        },
      ],
      prices: [{ amount: item.price, currency_code }],
    });
  }
}

async function removeProduct(container: Container, id: string) {
  const offers = await find(container, "offer", ["id"], { product_id: id });
  if (offers.length) {
    await deleteOffersWorkflow(container).run({
      input: { ids: offers.map((o) => o.id) },
    });
  }
  await deleteProductsWorkflow(container).run({ input: { ids: [id] } });
}

const sample = (folder: string, file: string) =>
  readFile(path.join(process.cwd(), "sample", folder, file));

async function uploadPicture(send: Send, file: string, isPhoto: boolean) {
  const data = await sample(isPhoto ? "photos" : "pictures", file);
  const type = isPhoto ? "image/jpeg" : "image/webp";
  const form = new FormData();
  form.append("files", new Blob([data], { type }), file);
  const { files } = await send("/vendor/uploads", form);
  return files[0].url as string;
}

/** Vendors can only upload pictures so far, so this goes around the API. */
async function uploadModel(container: Container, file: string) {
  const data = await sample("models", file);
  const { result } = await uploadFilesWorkflow(container).run({
    input: {
      files: [
        {
          filename: file,
          mimeType: "model/gltf-binary",
          content: data.toString("base64"),
          access: "public",
        },
      ],
    },
  });
  return result[0].url;
}
