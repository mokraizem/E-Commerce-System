import "server-only";
import { backend } from "./backend";
import type { Product } from "./samples";
import { awningIds, lookOf } from "./stalls";

type SellerAnswer = {
  id: string;
  name: string;
  handle: string;
  description: string | null;
  metadata: { awning?: string; sells?: string[] } | null;
};
type OfferAnswer = {
  id: string;
  prices: { amount: number; currency_code: string }[];
  product: { title: string; thumbnail: string | null };
};

/** Open shops, newest first. Waiting and paused ones never leave the backend. */
export async function listShops() {
  const answer = await backend
    .get<{ sellers: SellerAnswer[] }>(
      "/store/sellers?limit=6&order=-created_at",
    )
    // The page still opens while the backend is away.
    .catch(() => undefined);
  if (!answer?.ok) return [];
  return answer.data.sellers.map(({ name, handle }) => ({ name, handle }));
}

/** One open shop with everything it sells. */
export async function getShop(handle: string) {
  const query = new URLSearchParams({ handle, limit: "1" });
  const found = await backend.get<{ sellers: SellerAnswer[] }>(
    `/store/sellers?${query}`,
  );
  const seller = found.ok ? found.data.sellers[0] : undefined;
  if (!seller) return;

  const { id, name, description, metadata } = seller;
  const awning = awningIds.find((a) => a === metadata?.awning) ?? awningIds[0];
  const shop = {
    ...lookOf(awning),
    id,
    name,
    sells: metadata?.sells?.join(", ") ?? "",
  };
  const offers = await backend.get<{ offers: OfferAnswer[] }>(
    `/store/offers?seller_id=${id}&limit=100&order=created_at&fields=id,prices.amount,prices.currency_code,product.title,product.thumbnail`,
  );
  const products: Product[] = offers.ok
    ? offers.data.offers.map(({ id, prices, product }) => ({
        id,
        name: product.title,
        price: prices[0]?.amount ?? 0,
        image: photoPath(product.thumbnail),
        shop,
      }))
    : [];
  return {
    shop,
    awning,
    about: description ?? "",
    products,
  };
}

/** Our own server hands out the photos, so the address inside the site is enough. */
function photoPath(url: string | null) {
  return url ? new URL(url).pathname : "";
}
