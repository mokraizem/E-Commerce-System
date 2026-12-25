import type { Metadata } from "next";
import { getShopCash, getShopOrders } from "@/lib/own-shop";
import { Board } from "./board";

export const metadata: Metadata = { title: "Your orders, Market" };

export default async function Page() {
  const [orders, { month }] = await Promise.all([
    getShopOrders(),
    getShopCash(),
  ]);
  return <Board saved={orders} cash={month} />;
}
