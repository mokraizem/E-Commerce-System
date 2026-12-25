"use server";

import { z } from "zod";
import { backend } from "@/lib/backend";
import type { Product } from "@/lib/market";
import { tokenFor } from "@/lib/session";
import { findOffers } from "@/lib/shops";

/** What is in a bag, as it is now. Nothing if the market can't be reached. */
export async function checkBag(ids: string[]): Promise<Product[] | undefined> {
  const input = z.array(z.string().max(100)).max(100).safeParse(ids);
  if (!input.success) return;
  return findOffers(input.data).catch(() => undefined);
}

const line = (what: string) => z.string().trim().min(1, what).max(200);
const address = z.object({
  name: line("Enter the full name."),
  street: line("Enter the street and building."),
  city: line("Enter the city."),
  postcode: z.string().trim().max(20, "That postcode is too long."),
  country: z.string().length(2, "Choose the country."),
});

type Order = {
  key: string;
  items: { offer: string; count: number }[];
  method: string;
  /** What the customer sees. Another amount is refused. */
  total: number;
};
type Placed = { order: string } | { error: string };

const LATER = {
  error:
    "We can't place the order right now. Nothing was paid. Try again in a moment.",
};

/** Buys what is in the bag. The backend checks every price again. */
export async function placeOrder(
  order: Order,
  form: FormData,
): Promise<Placed> {
  const where = address.safeParse(Object.fromEntries(form));
  if (!where.success)
    return { error: where.error.issues[0]?.message ?? "Check the address." };
  const token = await tokenFor("customer");
  if (!token) return { error: "You were signed out. Sign in again." };
  const answer = await backend
    .post<{ order: string }>("/storefront/checkout", {
      token,
      body: { ...order, address: where.data },
    })
    .catch(() => undefined);
  if (answer?.ok) return answer.data;
  // The backend writes these for the customer.
  return answer?.status === 400 || answer?.status === 403
    ? { error: answer.message }
    : LATER;
}
