import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { backend } from "./backend";
import type { Delivery, Goods } from "./goods";
import { getViewer, readSession } from "./session";

/** The open shop of the vendor who is looking, with what a request about it needs. */
export const findOwnShop = cache(async () => {
  const [viewer, session] = await Promise.all([getViewer(), readSession()]);
  if (viewer?.role !== "vendor" || viewer.shop?.status !== "open" || !session)
    return;
  return {
    shop: viewer.shop,
    as: { token: session.token, shop: viewer.shop.id },
  };
});

/** For pages. The vendor page says what is missing, or asks to sign in. */
export async function getOwnShop() {
  return (await findOwnShop()) ?? redirect("/vendor");
}

export const getGoods = cache(async () => {
  const { as } = await getOwnShop();
  const answer = await backend.get<{
    goods: Goods[];
    delivery: Delivery | null;
  }>("/vendor/goods", as);
  if (!answer.ok) throw new Error(`The goods did not load: ${answer.message}`);
  return answer.data;
});

export type Category = { id: string; name: string };

export async function getCategoryChoices(): Promise<Category[]> {
  const answer = await backend.get<{ product_categories: Category[] }>(
    "/store/product-categories?limit=100&order=rank&fields=id,name",
  );
  if (!answer.ok)
    throw new Error(`The categories did not load: ${answer.message}`);
  return answer.data.product_categories.map(({ id, name }) => ({ id, name }));
}
