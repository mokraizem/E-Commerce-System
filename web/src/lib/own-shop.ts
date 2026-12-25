import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { backend } from "./backend";
import type { ShopCash } from "./cash";
import { type Delivery, type Goods, photoPath } from "./goods";
import type { Method } from "./market";
import type { CustomerLine } from "./messages";
import type { ShopOrder } from "./orders";
import type { ReturnedThing, ShopReturn, ShopReturns } from "./returns";
import {
  getViewer,
  readSession,
  readVisitedShop,
  type SellerAnswer,
  toShop,
} from "./session";
import { type TalkAnswer, toTalk } from "./shops";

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

type ReturnAnswer = Omit<ShopReturn, "items"> & {
  items: (Omit<ReturnedThing, "image" | "photo"> & {
    thumbnail: string | null;
    photo: string | null;
  })[];
};

/** What customers send back to the shop, the newest first. */
export async function getShopReturns(): Promise<ShopReturns> {
  const { as, at } = await getOwnShop();
  const answer = await backend.get<
    Omit<ShopReturns, "returns"> & { returns: ReturnAnswer[] }
  >(`${at}/boxes`, as);
  if (!answer.ok)
    throw new Error(`The returns did not load: ${answer.message}`);
  return {
    ...answer.data,
    returns: answer.data.returns.map((box) => ({
      ...box,
      items: box.items.map(({ thumbnail, photo, ...item }) => ({
        ...item,
        image: photoPath(thumbnail ?? ""),
        photo: photoPath(photo ?? ""),
      })),
    })),
  };
}

/** Everyone who wrote to the shop, and the answers it keeps to use again. */
export const getShopTalks = cache(async () => {
  const { as, at } = await getOwnShop();
  const answer = await backend.get<{
    talks: CustomerLine[];
    answers: string[];
  }>(`${at}/messages`, as);
  if (!answer.ok)
    throw new Error(`The messages did not load: ${answer.message}`);
  return answer.data;
});

export async function getShopTalk(customer: string) {
  const { as, at } = await getOwnShop();
  const answer = await backend.get<{ talk: TalkAnswer }>(
    `${at}/messages/${encodeURIComponent(customer)}`,
    as,
  );
  return answer.ok ? toTalk(answer.data.talk) : undefined;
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

/** What the shop owes the market for orders that were paid at the door. */
export async function getShopCash(): Promise<ShopCash> {
  const { as, at } = await getOwnShop();
  const answer = await backend.get<ShopCash>(`${at}/cash`, as);
  if (!answer.ok) throw new Error(`The cash did not load: ${answer.message}`);
  return answer.data;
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
