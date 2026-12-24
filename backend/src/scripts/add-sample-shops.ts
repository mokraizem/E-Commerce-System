import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createRegionsWorkflow,
  createShippingProfilesWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  approveSellerWorkflow,
  updateSellersWorkflow,
} from "@mercurjs/core/workflows";
import shops from "../../sample/shops.json";

type Shop = Omit<(typeof shops)[number], "products"> & {
  products: {
    title: string;
    description: string;
    price: number;
    stock: number;
    /** A photo, or a picture without a background. */
    photo?: string;
    picture?: string;
    /** In centimetres. */
    width?: number;
    height?: number;
  }[];
};

const api = "http://localhost:9000";
const currency_code = "usd";

/** Adds approved vendors with products and pictures (`dev sample`). Their password is public, so it only runs on your own computer. */
export default async function addSampleShops({ container }: ExecArgs) {
  const { hostname } = new URL(process.env.SITE_URL!);
  if (process.env.NODE_ENV === "production" || hostname !== "localhost") {
    throw new Error("The sample shops are only for your own computer.");
  }
  await addRegion(container);
  for (const shop of shops as Shop[]) await addShop(container, shop);
}

type Container = ExecArgs["container"];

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
          countries: ["us"],
          payment_providers: ["pp_system_default"],
        },
      ],
    },
  });
  await updateStoresWorkflow(container).run({
    input: { selector: {}, update: { default_region_id: result[0].id } },
  });
}

async function addShop(container: Container, shop: Shop) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { email, password, name, about, delivery, products } = shop;
  const { awning, sells, packs, arrives } = shop;
  // The stall shows these. Checkout uses the delivery option below.
  const metadata = { awning, sells, packs, arrives, delivery };

  const { data: existing } = await query.graph({
    entity: "seller",
    fields: ["id"],
    filters: { email },
  });
  if (existing.length) {
    await updateSellersWorkflow(container).run({
      input: { selector: { id: existing[0].id }, update: { metadata } },
    });
    log.info(`${name} is already there. Sign in as ${email}.`);
    return;
  }

  let headers: Record<string, string> = {};
  async function send(url: string, body: unknown, method = "POST") {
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
  }
  const signIn = async (action = "") => {
    const url = `/auth/member/emailpass${action}`;
    const { token } = await send(url, { email, password });
    headers = { ...headers, authorization: `Bearer ${token}` };
  };

  // The vendor signs up like any other, and is approved at once.
  await signIn("/register").catch(() => signIn());
  const { seller } = await send("/vendor/sellers", {
    name,
    email,
    member_email: email,
    description: about,
    currency_code,
    metadata,
  });
  await approveSellerWorkflow(container).run({
    input: { seller_id: seller.id },
  });
  await signIn();
  headers["x-seller-id"] = seller.id;

  // Where the goods are, and what delivery costs.
  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id"],
  });
  const channel = channels[0].id;
  const { result: profiles } = await createShippingProfilesWorkflow(
    container,
  ).run({ input: { data: [{ name: `${name} parcels`, type: "default" }] } });
  const profile = profiles[0].id;
  const { stock_location } = await send("/vendor/stock-locations", {
    name: `${name} workshop`,
  });
  const place = `/vendor/stock-locations/${stock_location.id}`;
  await send(`${place}/fulfillment-sets`, { name: `${name} delivery`, type: "shipping" });
  const { stock_location: full } = await send(
    `${place}?fields=*fulfillment_sets`,
    undefined,
    "GET",
  );
  const { fulfillment_set } = await send(
    `/vendor/fulfillment-sets/${full.fulfillment_sets[0].id}/service-zones`,
    {
      name: `${name} zone`,
      geo_zones: [{ type: "country", country_code: "us" }],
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
    prices: [{ currency_code, amount: delivery }],
    rules: [{ attribute: "enabled_in_store", value: "true", operator: "eq" }],
  });

  for (const [i, item] of products.entries()) {
    const file = item.photo ?? item.picture!;
    const folder = item.photo ? "photos" : "pictures";
    const data = await readFile(
      path.join(process.cwd(), "sample", folder, file),
    );
    const type = item.photo ? "image/jpeg" : "image/webp";
    const form = new FormData();
    form.append("files", new Blob([data], { type }), file);
    const { files } = await send("/vendor/uploads", form);
    const { url } = files[0];
    const { product } = await send("/vendor/products", {
      status: "published",
      title: item.title,
      description: item.description,
      thumbnail: url,
      images: [{ url }],
      variants: [{ title: "One size", sku: `${seller.handle}-${i + 1}` }],
    });
    await send(`/vendor/sales-channels/${channel}/products`, {
      add: [product.id],
    });
    await send("/vendor/offers", {
      sku: `OFFER-${i + 1}`,
      // A picture without a background can stand on the shelf at its true size.
      metadata: item.picture && {
        cutout: true,
        width: item.width,
        height: item.height,
      },
      variant_id: product.variants[0].id,
      shipping_profile_id: profile,
      inventory_items: [
        {
          title: item.title,
          required_quantity: 1,
          stock_levels: [
            { location_id: stock_location.id, stocked_quantity: item.stock },
          ],
        },
      ],
      prices: [{ amount: item.price, currency_code }],
    });
    log.info(`Added ${item.title}`);
  }
  log.info(
    `${name} is open: ${process.env.SITE_URL}/shops/${seller.handle}. Sign in as ${email}.`,
  );
}
