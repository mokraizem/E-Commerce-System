import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { toStreet } from "@/lib/goods";
import { getCategoryChoices, getGoods, getOwnShop } from "@/lib/own-shop";
import { getCommission } from "@/lib/shops";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Change a product, Market" };

type Props = { params: Promise<{ id: string }> };

export default async function Page({ params }: Props) {
  const [{ id }, { shop }, { goods }, categories, rates] = await Promise.all([
    params,
    getOwnShop(),
    getGoods(),
    getCategoryChoices(),
    getCommission(),
  ]);
  const product = goods.find((g) => g.id === id);
  if (!product || product.borrowed) notFound();
  return (
    <ProductForm
      key={id}
      goods={product}
      shop={toStreet(shop)}
      categories={categories}
      rates={rates}
      askDelivery={false}
    />
  );
}
