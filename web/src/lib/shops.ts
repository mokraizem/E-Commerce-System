import "server-only";
import { cache } from "react";
import { backend } from "./backend";
import type {
  Category,
  CheckoutOptions,
  Filter,
  Found,
  Method,
  Product,
  ProductPage,
  Rates,
  SentParcel,
  Shop,
  StartedReturn,
  Stocked,
} from "./market";
import { methods } from "./market";
import type { ShopLine, Talk, Thing } from "./messages";
import type { OwnReturn } from "./returns";
import { awningIds, lookOf } from "./stalls";

// A vendor writes the metadata, so nothing in it can be trusted to be there or to have the right type.
type Metadata = Record<string, unknown> | null;

type SellerAnswer = {
  id: string;
  name: string;
  handle: string;
  description: string | null;
  metadata: Metadata;
};
type OfferAnswer = {
  id: string;
  seller_id: string;
  variant_id: string;
  metadata: Metadata;
  handle: string;
  title: string;
  subtitle: string | null;
  finish: string | null;
  thumbnail: string | null;
  price: number;
  condition: { code: string; label: string };
  in_stock: boolean;
  stock: number | null;
};
type CatalogAnswer = {
  products: OfferAnswer[];
  sellers: SellerAnswer[];
  count: number;
};
type ProductAnswer = {
  product: {
    handle: string;
    title: string;
    subtitle: string | null;
    description: string | null;
    metadata: Metadata;
    images: { url: string }[];
    variants: {
      id: string;
      title: string;
      thumbnail: string | null;
      variant_rank: number | null;
      metadata: Metadata;
    }[];
  };
  offers: OfferAnswer[];
  sellers: SellerAnswer[];
};

/** The street never loads every shop at once. */
const ON_THE_STREET = 12;
const NEWEST = 30;
const MOST = 200;
/** On one page of the catalogue. */
export const PAGE = 24;

/** The newest open shops. Waiting and paused ones never leave the backend. */
export const getShops = cache(async () => {
  try {
    const found = await backend.get<{ sellers: SellerAnswer[]; count: number }>(
      `/store/sellers?limit=${NEWEST}&order=-created_at`,
    );
    if (found.ok)
      return { shops: found.data.sellers.map(toShop), count: found.data.count };
  } catch {
    // The page still opens while the backend is away.
  }
  return { shops: [] as Shop[], count: 0 };
});

/** The newest shops with what they sell. First the ones you can buy from, then the closed ones, then the empty ones. */
export async function getStreet() {
  const { shops, count } = await getShops();
  if (!shops.length) return { stalls: [] as Stocked[], count };
  const { products } = await findInCatalog({ shop: shops.map((s) => s.id) });
  const stalls = shops.map((shop) => ({
    shop,
    products: products.filter((p) => p.shop.id === shop.id),
  }));
  return {
    stalls: stalls
      .sort((a, b) => lateness(a) - lateness(b))
      .slice(0, ON_THE_STREET),
    count,
  };
}

/** The shops that someone follows and that are still open, in the order they were picked. */
export async function getFollowed(ids: string[]): Promise<Stocked[]> {
  const some = ids.slice(0, NEWEST);
  if (!some.length) return [];
  const query = new URLSearchParams(some.map((id) => ["id[]", id]));
  query.set("limit", String(NEWEST));
  const [found, { products }] = await Promise.all([
    backend
      .get<{ sellers: SellerAnswer[] }>(`/store/sellers?${query}`)
      .catch(() => undefined),
    findInCatalog({ shop: some }),
  ]);
  if (!found?.ok) return [];
  const shops = found.data.sellers.map(toShop);
  return some.flatMap((id) => {
    const shop = shops.find((s) => s.id === id);
    if (!shop) return [];
    return { shop, products: products.filter((p) => p.shop.id === id) };
  });
}

const lateness = ({ shop, products }: Stocked) =>
  products.length ? Number(shop.closed) : 2;

/** One open shop with everything it sells. */
export async function getShop(handle: string) {
  const query = new URLSearchParams({ handle, limit: "1" });
  const found = await backend.get<{ sellers: SellerAnswer[] }>(
    `/store/sellers?${query}`,
  );
  const seller = found.ok ? found.data.sellers[0] : undefined;
  if (!seller) return;
  const { products } = await findInCatalog({ shop: [seller.id] });
  return { shop: toShop(seller), about: seller.description ?? "", products };
}

/** Products in open shops whose name, caption or description has these words. */
export const searchProducts = async (words: string) =>
  (await findInCatalog({ q: words, limit: 8 })).products;

/** What passes the filters on the browse page. */
export const browseProducts = (
  { category, shop, max, sort, seed }: Filter,
  offset = 0,
  limit = PAGE,
) =>
  findInCatalog({
    category,
    shop: shop ? [shop] : undefined,
    max,
    sort,
    seed,
    limit,
    offset,
  });

/** What the market keeps of a sale. An admin sets it. */
export async function getCommission() {
  const answer = await backend.get<{ commission: Rates }>("/storefront");
  if (!answer.ok) throw new Error(`Commission: ${answer.message}`);
  return answer.data.commission;
}

/** The price of the most expensive thing in the market. */
export async function getHighestPrice() {
  const { products } = await findInCatalog({ sort: "high", limit: 1 });
  return products[0]?.price ?? 0;
}

/** The categories that the admin shows, in the admin's order. */
export async function getCategories(): Promise<Category[]> {
  const found = await backend
    .get<{ product_categories: Category[] }>(
      "/store/product-categories?limit=100&order=rank&fields=handle,name",
    )
    .catch(() => undefined);
  if (!found?.ok) return [];
  return found.data.product_categories.map(({ handle, name }) => ({
    handle,
    name,
  }));
}

/** One product, every shop that sells it, and what else to buy with it. */
export async function getProduct(
  handle: string,
): Promise<ProductPage | undefined> {
  const found = await backend.get<ProductAnswer>(
    `/storefront/products/${encodeURIComponent(handle)}`,
  );
  if (!found.ok) return;
  const { product, sellers } = found.data;
  const shops = sellers.map(toShop);
  const offers = found.data.offers.flatMap((offer) => {
    const [made] = toProducts([offer], shops);
    return made ? { ...made, variant: offer.variant_id } : [];
  });
  const { model, parts } = product.metadata ?? {};
  const spare = Array.isArray(parts) ? parts.map(String) : [];
  const [more, fitting] = await Promise.all([
    findInCatalog({ shop: shops.map((s) => s.id) }),
    spare.length ? findInCatalog({ handle: spare }) : undefined,
  ]);
  return {
    handle: product.handle,
    name: product.title,
    caption: product.subtitle ?? "",
    about: product.description ?? "",
    images: product.images.map((i) => filePath(i.url)),
    model: typeof model === "string" && model ? filePath(model) : undefined,
    variants: product.variants
      .filter((v) => offers.some((o) => o.variant === v.id))
      .sort((a, b) => (a.variant_rank ?? 0) - (b.variant_rank ?? 0))
      .map((v) => ({
        id: v.id,
        name: v.title,
        image: filePath(v.thumbnail) || filePath(product.images[0]?.url),
        color: colour(v.metadata?.color),
        backdrop: colour(v.metadata?.backdrop),
      })),
    offers,
    more: more.products.filter(
      (p) => p.handle !== handle && !spare.includes(p.handle),
    ),
    // In the vendor's own order.
    parts: spare.flatMap(
      (h) => fitting?.products.find((p) => p.handle === h) ?? [],
    ),
  };
}

/** These offers as they are now. What is no longer for sale is missing. */
export async function findOffers(ids: string[]) {
  const found = await backend.post<CatalogAnswer>("/storefront/bag", {
    body: { offers: ids },
  });
  if (!found.ok) throw new Error(`Bag: ${found.message}`);
  const { products, sellers } = found.data;
  return toProducts(products, sellers.map(toShop));
}

/** The ways to pay and where to send it. Nothing while the market can't take orders. */
export async function getCheckout(token: string) {
  const answer = await backend
    .get<CheckoutOptions>("/storefront/checkout", { token })
    .catch(() => undefined);
  return answer?.ok ? answer.data : undefined;
}

/** What each shop sends for one order, or nothing if it isn't this customer's. */
export async function getOrder(id: string, token: string) {
  const answer = await backend.get<{ parcels: Raw<SentParcel>[] }>(
    `/storefront/orders/${encodeURIComponent(id)}`,
    { token },
  );
  if (!answer.ok) {
    if (answer.status < 500) return;
    throw new Error(`The order did not load: ${answer.message}`);
  }
  return answer.data.parcels.map((parcel) => fromRaw<SentParcel>(parcel));
}

export type PastOrder = {
  id: string;
  /** When it was placed. */
  placed: string;
  parcels: PastParcel[];
};

export type PastParcel = {
  number: number;
  state: "waiting" | "packed" | "sent" | "delivered" | "cancelled";
  shop: Shop;
  currency: string;
  /** With delivery. */
  total: number;
  refunded: number;
  arrived: string | null;
  /** Until then something of it can go back. */
  back_until: string | null;
  returns: StartedReturn[];
  items: {
    id: string;
    offer: string | null;
    name: string;
    finish: string | null;
    image: string;
    count: number;
  }[];
};

/** Our backend's answer about a customer, with a shop and pictures the way the site uses them. */
type Raw<T> = Omit<T, "shop" | "items"> & {
  seller: SellerAnswer;
  items: Record<string, unknown>[];
};
const fromRaw = <T>({ seller, items, ...rest }: Raw<T>) =>
  ({
    ...rest,
    shop: toShop(seller),
    items: items.map(({ thumbnail, photo, ...item }) => ({
      ...item,
      image: filePath(thumbnail as string | null),
      photo: filePath(photo as string | null),
    })),
  }) as T;

/** The customer's own orders, newest first. Nothing when the market can't be asked. */
export async function getOrders(token: string) {
  const answer = await backend
    .get<{
      orders: (Omit<PastOrder, "parcels"> & { parcels: Raw<PastParcel>[] })[];
    }>("/storefront/orders", { token })
    .catch(() => undefined);
  if (!answer?.ok) return;
  return answer.data.orders.map<PastOrder>((order) => ({
    ...order,
    parcels: order.parcels.map((parcel) => fromRaw<PastParcel>(parcel)),
  }));
}

/** Something this customer sends back, or nothing if it isn't theirs. */
export async function getReturn(id: string, token: string) {
  const answer = await backend.get<{ return: Raw<OwnReturn> }>(
    `/storefront/returns/${encodeURIComponent(id)}`,
    { token },
  );
  return answer.ok ? fromRaw<OwnReturn>(answer.data.return) : undefined;
}

/** Everyone this customer wrote with, the newest first. */
export async function getTalks(token: string): Promise<ShopLine[]> {
  const answer = await backend.get<{
    talks: { seller: SellerAnswer; last: ShopLine["last"] }[];
  }>("/storefront/messages", { token });
  if (!answer.ok) throw new Error(`Messages: ${answer.message}`);
  return answer.data.talks.map(({ seller, last }) => ({
    shop: toShop(seller),
    last,
  }));
}

type ThingAnswer = Omit<Thing, "image"> & { thumbnail: string | null };
export type TalkAnswer = Omit<Talk, "shop" | "things" | "notes"> & {
  seller: SellerAnswer;
  things: ThingAnswer[];
  notes: (Omit<Talk["notes"][number], "thing"> & {
    thing: ThingAnswer | null;
  })[];
};
const toThing = ({ id, name, thumbnail }: ThingAnswer): Thing => ({
  id,
  name,
  image: filePath(thumbnail),
});
export const toTalk = ({
  seller,
  things,
  notes,
  ...talk
}: TalkAnswer): Talk => ({
  ...talk,
  shop: toShop(seller),
  things: things.map(toThing),
  notes: notes.map((note) => ({
    ...note,
    thing: note.thing && toThing(note.thing),
  })),
});

/** What this customer and a shop wrote to each other. Nothing if there is no such shop. */
export async function getTalk(handle: string, token: string) {
  const answer = await backend.get<{ talk: TalkAnswer }>(
    `/storefront/messages/${encodeURIComponent(handle)}`,
    { token },
  );
  return answer.ok ? toTalk(answer.data.talk) : undefined;
}

type Query = {
  q?: string;
  category?: string;
  shop?: string[];
  handle?: string[];
  max?: number;
  sort?: string;
  seed?: string;
  limit?: number;
  offset?: number;
};

async function findInCatalog(filter: Query): Promise<Found> {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries({ limit: MOST, ...filter }))
    for (const one of [value ?? []].flat()) query.append(name, String(one));
  const found = await backend
    .get<CatalogAnswer>(`/storefront/products?${query}`)
    .catch(() => undefined);
  if (!found?.ok) return { products: [], count: 0 };
  const { products, sellers, count } = found.data;
  return { products: toProducts(products, sellers.map(toShop)), count };
}

function toProducts(offers: OfferAnswer[], shops: Shop[]) {
  return offers.flatMap<Product>((offer) => {
    const shop = shops.find((s) => s.id === offer.seller_id);
    if (!shop) return [];
    const { cutout, width, height } = offer.metadata ?? {};
    return {
      id: offer.id,
      handle: offer.handle,
      name: offer.title,
      caption: offer.subtitle || undefined,
      finish: offer.finish ?? undefined,
      condition:
        offer.condition.code === "new" ? undefined : offer.condition.label,
      soldOut: !offer.in_stock,
      stock: offer.stock ?? undefined,
      price: offer.price,
      image: filePath(offer.thumbnail),
      size:
        cutout === true && isSize(width) && isSize(height)
          ? { width, height }
          : undefined,
      shop,
    };
  });
}

function toShop({ id, handle, name, metadata }: SellerAnswer): Shop {
  const { awning, closed, sells, packs, arrives } = metadata ?? {};
  const { delivery, returns, payments } = metadata ?? {};
  const known = awningIds.find((a) => a === awning) ?? awningIds[0];
  return {
    ...lookOf(known),
    id,
    handle,
    name,
    awning: known,
    closed: closed === true,
    sells: Array.isArray(sells) ? sells.map(String) : [],
    packs: amount(packs),
    arrives: amount(arrives),
    delivery: amount(delivery),
    // A shop that never chose gives 30 days, like in the backend.
    returns: amount(returns) ?? 30,
    // A shop that never chose takes cards, like in the backend.
    pays: Array.isArray(payments)
      ? methodIds.filter((m) => payments.includes(m))
      : ["card"],
  };
}

const methodIds = Object.keys(methods) as Method[];

const amount = (value: unknown) =>
  typeof value === "number" && value >= 0 ? value : undefined;

/** From a ring to a wardrobe. Anything else would break the shelf. */
const isSize = (value: unknown): value is number =>
  typeof value === "number" && value >= 0.5 && value <= 250;

/** It ends up in a style, so only a plain colour passes. */
const colour = (value: unknown) =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
    ? value
    : undefined;

/** Our own server hands out the photos and 3D files, so the address inside the site is enough. */
function filePath(url?: string | null) {
  return url && URL.canParse(url) ? new URL(url).pathname : "";
}
