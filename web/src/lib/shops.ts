import "server-only";
import { type Answer, backend } from "./backend";
import type { Product, Shop, Stocked } from "./market";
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
  metadata: Metadata;
  prices: { amount: number; currency_code: string }[];
  product: { title: string; thumbnail: string | null };
};

/** The street never loads every shop at once. */
const ON_THE_STREET = 12;
const NEWEST = 30;

/** The newest open shops with what they sell. Shops that have something to sell come first. Waiting and paused ones never leave the backend. */
export async function getStreet() {
  const nothing = { stalls: [] as Stocked[], count: 0 };
  try {
    const found = await backend.get<{ sellers: SellerAnswer[]; count: number }>(
      `/store/sellers?limit=${NEWEST}&order=-created_at`,
    );
    if (!found.ok || !found.data.sellers.length) return nothing;
    const shops = found.data.sellers.map(toShop);
    const products = await listProducts(shops);
    const stalls = shops.map((shop) => ({
      shop,
      products: products.filter((p) => p.shop === shop),
    }));
    return {
      stalls: stalls
        .sort((a, b) => Number(!a.products.length) - Number(!b.products.length))
        .slice(0, ON_THE_STREET),
      count: found.data.count,
    };
  } catch {
    // The page still opens while the backend is away.
    return nothing;
  }
}

/** One open shop with everything it sells. */
export async function getShop(handle: string) {
  const query = new URLSearchParams({ handle, limit: "1" });
  const found = await backend.get<{ sellers: SellerAnswer[] }>(
    `/store/sellers?${query}`,
  );
  const seller = found.ok ? found.data.sellers[0] : undefined;
  if (!seller) return;
  const shop = toShop(seller);
  return {
    shop,
    about: seller.description ?? "",
    products: await listProducts([shop]),
  };
}

/** Products in open shops whose name or description has these words. */
export async function searchProducts(words: string): Promise<Product[]> {
  const found = await backend.get<{ products: { id: string }[] }>(
    `/store/products?${new URLSearchParams({ q: words, limit: "10", fields: "id" })}`,
  );
  if (!found.ok || !found.data.products.length) return [];
  const query = offerQuery(8);
  for (const { id } of found.data.products) query.append("product_id[]", id);
  const offers = await backend.get<{ offers: OfferAnswer[] }>(
    `/store/offers?${query}`,
  );
  if (!offers.ok || !offers.data.offers.length) return [];
  const sellers = new URLSearchParams();
  for (const id of new Set(offers.data.offers.map((o) => o.seller_id)))
    sellers.append("id[]", id);
  const shops = await backend.get<{ sellers: SellerAnswer[] }>(
    `/store/sellers?${sellers}`,
  );
  return shops.ok ? toProducts(offers, shops.data.sellers.map(toShop)) : [];
}

async function listProducts(shops: Shop[]) {
  const query = offerQuery(100);
  for (const { id } of shops) query.append("seller_id[]", id);
  return toProducts(
    await backend.get<{ offers: OfferAnswer[] }>(`/store/offers?${query}`),
    shops,
  );
}

const offerQuery = (limit: number) =>
  new URLSearchParams({
    limit: String(limit),
    order: "created_at",
    fields:
      "id,seller_id,metadata,prices.amount,prices.currency_code,product.title,product.thumbnail",
  });

function toProducts(answer: Answer<{ offers: OfferAnswer[] }>, shops: Shop[]) {
  if (!answer.ok) return [];
  return answer.data.offers.flatMap<Product>((offer) => {
    const shop = shops.find((s) => s.id === offer.seller_id);
    if (!shop) return [];
    const { cutout, width, height } = offer.metadata ?? {};
    return {
      id: offer.id,
      name: offer.product.title,
      price: offer.prices[0]?.amount ?? 0,
      image: photoPath(offer.product.thumbnail),
      size:
        cutout === true && isSize(width) && isSize(height)
          ? { width, height }
          : undefined,
      shop,
    };
  });
}

function toShop({ id, handle, name, metadata }: SellerAnswer): Shop {
  const { awning, sells, packs, arrives, delivery } = metadata ?? {};
  const known = awningIds.find((a) => a === awning) ?? awningIds[0];
  return {
    ...lookOf(known),
    id,
    handle,
    name,
    awning: known,
    sells: Array.isArray(sells) ? sells.map(String) : [],
    packs: amount(packs),
    arrives: amount(arrives),
    delivery: amount(delivery),
  };
}

const amount = (value: unknown) =>
  typeof value === "number" && value >= 0 ? value : undefined;

/** From a ring to a wardrobe. Anything else would break the shelf. */
const isSize = (value: unknown): value is number =>
  typeof value === "number" && value >= 0.5 && value <= 250;

/** Our own server hands out the photos, so the address inside the site is enough. */
function photoPath(url: string | null) {
  return url ? new URL(url).pathname : "";
}
