import type { Metadata } from "next";
import { getOwnShop, getShopCash, getShopMethods } from "@/lib/own-shop";
import { Owes } from "./owes";
import { PaymentMethods } from "./payment-methods";

export const metadata: Metadata = { title: "Payments, Market" };

export default async function Page() {
  const [{ shop }, methods, cash] = await Promise.all([
    getOwnShop(),
    getShopMethods(),
    getShopCash(),
  ]);
  const takesCash = methods.some((m) => m.id === "cash" && m.on && m.works);
  if (!takesCash && !cash.lines.length && !cash.sent)
    return (
      <main className="page-width pt-26 pb-22">
        <PaymentMethods saved={methods} isAlone />
      </main>
    );
  return (
    <Owes cash={cash} shop={shop.name}>
      <PaymentMethods saved={methods} />
    </Owes>
  );
}
