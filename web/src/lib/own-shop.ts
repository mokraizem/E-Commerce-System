import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { backend } from "./backend";
import { type Delivery, type Goods, photoPath } from "./goods";
import type { Method } from "./market";
import type { ShopOrder } from "./orders";
import {
  getViewer,
  readSession,
  readVisitedShop,
  type SellerAnswer,
  toShop,
} from "./session";

/** The open shop of the vendor who is looking, or the one an admin works in, with what a request about it needs. */
export const findOwnShop = cache(async () => {
  const [viewer, session] = await Promise.all([getViewer(), readSession()]);
  if (!session) return;
  const { token } = session;
  if (viewer?.role === "admin") {
    const shop = await findVisitedShop(token);
    return shop && { shop, as: { token }, at: `/admin/shops/${shop.id}` };
  }
  if (viewer?.role !== "vendor" || viewer.shop?.status !== "open") return;
  return {
    shop: viewer.shop,
    as: { token, shop: viewer.shop.id },
    /** Where the backend answers about this shop. */
    at: "/vendor",
  };
});

async function findVisitedShop(token: string) {
  const id = await readVisitedShop();
  if (!id) return;
  const answer = await backend.get<{ seller: SellerAnswer }>(
    `/admin/sellers/${encodeURIComponent(id)}`,
    { token },
  );
  return answer.ok ? toShop(answer.data.seller) : undefined;
}

/** For pages. The vendor page says what is missing, or asks to sign in. */
export async function getOwnShop() {
  return (await findOwnShop()) ?? redirect("/vendor");
}

export const getGoods = cache(async () => {
  const { as, at } = await getOwnShop();
  const answer = await backend.get<{
    goods: Goods[];
    delivery: Delivery | null;
  }>(`${at}/goods`, as);
  if (!answer.ok) throw new Error(`The goods did not load: ${answer.message}`);
  return answer.data;
});

type OrderAnswer = Omit<ShopOrder, "items"> & {
  items: (Omit<ShopOrder["items"][number], "image"> & {
    thumbnail: string | null;
  })[];
};

/** What the shop has to pack and send, and what left lately. */
export async function getShopOrders(): Promise<ShopOrder[]> {
  const { as, at } = await getOwnShop();
  const answer = await backend.get<{ parcels: OrderAnswer[] }>(
    `${at}/parcels`,
    as,
  );
  if (!answer.ok) throw new Error(`The orders did not load: ${answer.message}`);
  return answer.data.parcels.map((order) => ({
    ...order,
    items: order.items.map(({ thumbnail, ...item }) => ({
      ...item,
      image: photoPath(thumbnail ?? ""),
    })),
  }));
}

export type ShopMethod = {
  id: Method;
  on: boolean;
  /** The market can take it. With `test`, no money moves. */
  works: boolean;
  test: boolean;
};

export async function getShopMethods(): Promise<ShopMethod[]> {
  const { as, at } = await getOwnShop();
  const answer = await backend.get<{ methods: ShopMethod[] }>(
    `${at}/payments`,
    as,
  );
  if (!answer.ok)
    throw new Error(`The payment methods did not load: ${answer.message}`);
  return answer.data.methods;
}

export type Category = { id: string; name: string };

export async function getCategoryChoices(): Promise<Category[]> {
  const answer = await backend.get<{ product_categories: Category[] }>(
    "/store/product-categories?limit=100&order=rank&fields=id,name",
  );
  if (!answer.ok)
    throw new Error(`The categories did not load: ${answer.message}`);
  return answer.data.product_categories.map(({ id, name }) => ({ id, name }));
}
