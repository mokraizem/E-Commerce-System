import type { Metadata } from "next";
import { getShopMethods } from "@/lib/own-shop";
import { PaymentMethods } from "./payment-methods";

export const metadata: Metadata = { title: "Payments, Market" };

export default async function Page() {
  return <PaymentMethods saved={await getShopMethods()} />;
}
