import type { Metadata } from "next";
import { toStreet } from "@/lib/goods";
import { getGoods, getOwnShop } from "@/lib/own-shop";
import { ProductList } from "./product-list";

export const metadata: Metadata = { title: "Your products, Market" };

export default async function Page() {
  const [{ shop }, { goods, delivery }] = await Promise.all([
    getOwnShop(),
    getGoods(),
  ]);
  return (
    <ProductList shop={toStreet(shop)} saved={goods} delivery={delivery} />
  );
}
