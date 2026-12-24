import type { Metadata } from "next";
import { toStreet } from "@/lib/goods";
import { getCategoryChoices, getGoods, getOwnShop } from "@/lib/own-shop";
import { getCommission } from "@/lib/shops";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "New product, Market" };

export default async function Page() {
  const [{ shop }, { delivery }, categories, rates] = await Promise.all([
    getOwnShop(),
    getGoods(),
    getCategoryChoices(),
    getCommission(),
  ]);
  return (
    <ProductForm
      shop={toStreet(shop)}
      categories={categories}
      rates={rates}
      askDelivery={!delivery}
    />
  );
}
