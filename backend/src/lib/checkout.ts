import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils";
import {
  capturePaymentWorkflow,
  createCartWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  addOfferToCartWorkflow,
  addSellerShippingMethodToCartWorkflow,
  completeCartWithSplitOrdersWorkflow,
  listSellerShippingOptionsForCartWorkflow,
} from "@mercurjs/core/workflows";
import { checkCash } from "./cash";
import { findOffers, type Offer } from "./catalog";
import { checkOpen } from "./closed";
import { COUNTRY } from "./money";
import {
  type Method,
  openMethods,
  providers,
  shopsRefusing,
} from "./payments";

export type Address = {
  name: string;
  street: string;
  city: string;
  postcode: string;
  country: string;
};

export type Purchase = {
  /** Made by the browser once per try, so sending the same order twice buys once. */
  key: string;
  items: { offer: string; count: number }[];
  address: Address;
  method: Method;
  /** What the customer saw. A different amount is never charged. */
  total: number;
};

/** Something the customer can solve. The message is for them. */
const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

const cents = (amount: unknown) => Math.round(Number(amount) * 100);

/** Medusa writes its own name for Palestine at every start. */
const placeName = (c: { iso_2: string; display_name: string }) =>
  c.iso_2 === COUNTRY.code ? COUNTRY.name : c.display_name;

/** The market's region, sales channel and the countries it delivers to. */
export async function marketOf(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["default_region_id", "default_sales_channel_id"],
  });
  const { default_region_id: region, default_sales_channel_id: channel } =
    stores[0] ?? {};
  if (!region || !channel) throw refuse("The market can't take orders yet.");
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["countries.iso_2", "countries.display_name"],
    filters: { id: region },
  });
  const countries = (regions[0]?.countries ?? []).flatMap((c) =>
    c ? [{ code: c.iso_2, name: placeName(c) }] : [],
  );
  return { region, channel, countries };
}

/** The order that this try already made, if any. */
async function findOrder(
  container: MedusaContainer,
  customer_id: string,
  key: string,
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "order_group",
    fields: ["id", "metadata"],
    filters: { customer_id },
    pagination: { take: 20, skip: 0, order: { created_at: "DESC" } },
  });
  return data.find((group) => group.metadata?.key === key)?.id;
}

/** Turns a bag into one order, split by shop. Returns its id. */
export async function buy(
  container: MedusaContainer,
  customer_id: string,
  purchase: Purchase,
): Promise<string> {
  // One order at a time per customer, or a double click could buy twice.
  return container
    .resolve(Modules.LOCKING)
    .execute(
      `buy:${customer_id}`,
      async () =>
        (await findOrder(container, customer_id, purchase.key)) ??
        (await placeOrder(container, customer_id, purchase)),
      { timeout: 60 },
    );
}

async function placeOrder(
  container: MedusaContainer,
  customer_id: string,
  { key, items, address, method, total }: Purchase,
) {
  const provider_id = providers[method];
  if (!provider_id || !(await openMethods(container)).includes(method))
    throw refuse("You can't pay this way right now.");

  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const [offers, market, { data: customers }] = await Promise.all([
    findOffers(
      container,
      items.map((i) => i.offer),
    ),
    marketOf(container),
    query.graph({
      entity: "customer",
      fields: ["email"],
      filters: { id: customer_id },
    }),
  ]);
  const sellers = [...new Set(offers.map((o) => o.seller_id))];
  await checkOpen(container, sellers);
  const lines = items.map(({ offer: id, count }) => {
    const offer = offers.find((o) => o.id === id);
    if (!offer) throw refuse("Something in your bag is no longer for sale.");
    if (offer.stock !== null && offer.stock < count)
      throw refuse(
        offer.stock
          ? `Only ${offer.stock} left of ${offer.title}.`
          : `${offer.title} is sold out.`,
      );
    return { offer, count };
  });
  checkOneShopEach(lines.map((l) => l.offer));

  const refusing = await shopsRefusing(container, method, sellers);
  if (refusing.length)
    throw refuse(`${refusing.join(" and ")} can't be paid this way.`);
  if (method === "cash") await checkCash(container, sellers);
  if (!market.countries.some((c) => c.code === address.country))
    throw refuse("The market doesn't deliver to that country yet.");

  const [first_name = "", ...rest] = address.name.split(/\s+/);
  const place = {
    first_name,
    last_name: rest.join(" "),
    address_1: address.street,
    city: address.city,
    postal_code: address.postcode,
    country_code: address.country,
  };
  const { result: cart } = await createCartWorkflow(container).run({
    input: {
      region_id: market.region,
      sales_channel_id: market.channel,
      customer_id,
      email: customers[0]?.email ?? undefined,
      shipping_address: place,
      billing_address: place,
      // Every shop's order gets a copy of this.
      metadata: { key, method },
    },
  });
  const cart_id = cart.id;
  await addOfferToCartWorkflow(container).run({
    input: {
      cart_id,
      items: lines.map(({ offer, count }) => ({
        offer_id: offer.id,
        variant_id: offer.variant_id,
        quantity: count,
        requires_shipping: true,
        metadata: { offer_id: offer.id },
      })),
    },
  });
  await addDelivery(container, cart_id, offers);

  await createPaymentCollectionForCartWorkflow(container).run({
    input: { cart_id },
  });
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["payment_collection.id", "payment_collection.amount"],
    filters: { id: cart_id },
  });
  const collection = carts[0]?.payment_collection;
  if (!collection || cents(collection.amount) !== cents(total))
    throw refuse("A price or the delivery cost changed. Look at your bag again.");

  await createPaymentSessionsWorkflow(container).run({
    input: { payment_collection_id: collection.id, provider_id, customer_id },
  });
  const { result } = await completeCartWithSplitOrdersWorkflow(container).run({
    input: { cart_id },
  });
  // Cash changes hands at the door.
  if (method !== "cash") await takeMoney(container, collection.id);
  if (!result.order_group_id)
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Cart ${cart_id} made no order.`,
    );
  return result.order_group_id;
}

/** Medusa prices a variant once per cart, so the same thing can't come from two shops in one order. */
function checkOneShopEach(offers: Offer[]) {
  const seen = new Set<string>();
  for (const { variant_id, title } of offers) {
    if (seen.has(variant_id))
      throw refuse(
        `${title} is in your bag twice, from two offers. Save one of them for later and order it on its own.`,
      );
    seen.add(variant_id);
  }
}

/** Every shop sends its own parcel. */
async function addDelivery(
  container: MedusaContainer,
  cart_id: string,
  offers: Offer[],
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const [{ data: details }, { result }] = await Promise.all([
    query.graph({
      entity: "offer",
      fields: ["seller_id", "shipping_profile_id", "seller.name"],
      filters: { id: offers.map((o) => o.id) },
    }),
    listSellerShippingOptionsForCartWorkflow(container).run({
      input: { cart_id, is_return: false },
    }),
  ]);
  const byShop = result as unknown as Record<
    string,
    { id: string; shipping_profile_id: string; amount: number }[]
  >;
  const chosen = new Set<string>();
  for (const { seller_id, shipping_profile_id, seller } of details) {
    const [cheapest] = (byShop[seller_id] ?? [])
      .filter((o) => o.shipping_profile_id === shipping_profile_id)
      .sort((a, b) => a.amount - b.amount);
    if (!cheapest)
      throw refuse(`${seller?.name ?? "A shop"} doesn't deliver there yet.`);
    chosen.add(cheapest.id);
  }
  await addSellerShippingMethodToCartWorkflow(container).run({
    input: { cart_id, options: [...chosen].map((id) => ({ id })) },
  });
}

/** The order exists only once the payment is allowed, so taking the money comes last. */
export async function takeMoney(container: MedusaContainer, collection: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "payment",
    fields: ["id", "captured_at"],
    filters: { payment_collection_id: collection },
  });
  for (const payment of data) {
    if (payment.captured_at) continue;
    try {
      await capturePaymentWorkflow(container).run({
        input: { payment_id: payment.id },
      });
    } catch (error) {
      // The order stands. An admin can still take the money.
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`Payment ${payment.id} was not taken: ${error}`);
    }
  }
}
