import type { Metadata } from "next";
import { getOwnShop, getShopReturns } from "@/lib/own-shop";
import { lookOf, paintOf } from "@/lib/stalls";
import { Returns } from "./returns";
import { Rules } from "./rules";

export const metadata: Metadata = { title: "What comes back, Market" };

export default async function Page() {
  const [{ shop }, { returns, days, address }] = await Promise.all([
    getOwnShop(),
    getShopReturns(),
  ]);
  const look = lookOf(shop.awning);
  return (
    <main style={paintOf(look)} className="bg-pavement pt-28">
      <Returns boxes={returns} tape={look.dot} />
      <div className="bg-paper">
        <Rules saved={{ days, address }} />
      </div>
    </main>
  );
}
