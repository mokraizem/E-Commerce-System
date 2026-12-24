import type { Metadata } from "next";
import { getShopOrders } from "@/lib/own-shop";
import { Board } from "./board";

export const metadata: Metadata = { title: "Your orders, Market" };

export default async function Page() {
  return <Board saved={await getShopOrders()} />;
}
