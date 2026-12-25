import type { Metadata } from "next";
import { toProduct, toStreet } from "@/lib/goods";
import { getGoods, getOwnShop } from "@/lib/own-shop";
import { MyShop } from "./my-shop";

export const metadata: Metadata = { title: "My shop, Market" };

export default async function Page() {
  const [{ shop }, { goods }] = await Promise.all([getOwnShop(), getGoods()]);
  const saved = toStreet(shop);
  return (
    <MyShop
      saved={saved}
      goods={goods.filter((g) => !g.hidden).map((g) => toProduct(g, saved))}
    />
  );
}
