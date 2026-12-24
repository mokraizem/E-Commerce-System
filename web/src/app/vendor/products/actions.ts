"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type Answer, backend } from "@/lib/backend";
import {
  type Delivery,
  type Goods,
  type GoodsInput,
  MOST_PHOTOS,
  NAME_LENGTH,
} from "@/lib/goods";
import { findOwnShop } from "@/lib/own-shop";

type Failed = { error: string };
/** What was asked for, or the first thing to fix. */
type Outcome<T> = Failed | { error?: undefined; data: T };

const LATER = { error: "Something went wrong on our side. Try again." };
const NO_SHOP = {
  error: "You were signed out, or your shop is paused. Open My shop to see.",
};

const id = z.string().regex(/^[\w-]{1,60}$/);
const price = z
  .number("Set a price first.")
  .positive("Set a price first.")
  .max(1_000_000, "That price is too high.")
  .multipleOf(0.01, "Use whole cents in the price.");
const stock = z
  .number("Say how many you have.")
  .int("Say how many you have in whole numbers.")
  .min(0)
  .max(100_000, "That is more than we can count.");
const days = z
  .number("Say how many days packing and delivery take.")
  .int("Use whole days.")
  .min(0)
  .max(90, "Use 90 days or less.");
const size = z
  .number()
  .min(0.5, "Use at least 0.5 cm, or leave the size out.")
  .max(1000, "Use 1000 cm or less.")
  .nullable();

const deliveryForm = z.object({
  fee: z
    .number("Say what delivery costs. It can be 0.")
    .min(0)
    .max(10_000, "That delivery price is too high.")
    .multipleOf(0.01, "Use whole cents for delivery."),
  packs: days,
  arrives: days,
});

const goodsForm = z.object({
  photos: z
    .array(z.string())
    .min(1, "Add at least one photo.")
    .max(MOST_PHOTOS, `Use at most ${MOST_PHOTOS} photos.`),
  name: z.string().trim().min(1, "Say what it is.").max(NAME_LENGTH),
  price,
  stock,
  category: z.string().min(1, "Pick where people should find it."),
  about: z.string().trim().max(2000, "Keep it under 2,000 characters."),
  width: size,
  height: size,
  cutout: z.boolean(),
  hidden: z.boolean(),
});

const firstError = (error: z.ZodError): Failed => ({
  error: error.issues[0]?.message ?? "Check the form.",
});

/** Asks the backend something about the vendor's own shop. */
async function ask<T>(
  method: "post" | "delete",
  path: string,
  body?: unknown,
): Promise<Outcome<T>> {
  const own = await findOwnShop();
  if (!own) return NO_SHOP;
  const answer: Answer<T> = await backend[method]<T>(`/vendor/goods${path}`, {
    ...own.as,
    body,
  });
  if (answer.ok) {
    // Going back in the browser must not show the old list.
    revalidatePath("/vendor/products", "layout");
    return { data: answer.data };
  }
  if (answer.status === 401 || answer.status === 403) return NO_SHOP;
  if (answer.status >= 500 || !answer.message) return LATER;
  // It says why in words that are meant for the vendor.
  return { error: answer.message };
}

/** Adds a product, or changes one when it has an id. */
export async function saveGoods(
  input: GoodsInput,
  { old, delivery }: { old?: string; delivery?: Delivery },
): Promise<Outcome<Goods>> {
  const goods = goodsForm.safeParse(input);
  if (!goods.success) return firstError(goods.error);
  const costs = deliveryForm.optional().safeParse(delivery);
  if (!costs.success) return firstError(costs.error);
  const saved = await ask<{ goods: Goods }>(
    "post",
    old ? `/${id.parse(old)}` : "",
    old ? goods.data : { ...goods.data, delivery: costs.data },
  );
  return "data" in saved ? { data: saved.data.goods } : saved;
}

const change = z.object({
  price: price.optional(),
  stock: stock.optional(),
  hidden: z.boolean().optional(),
});

/** One of the quick changes in the list. */
export async function changeGoods(
  goods: string,
  input: z.infer<typeof change>,
): Promise<Outcome<Goods>> {
  const changed = change.safeParse(input);
  if (!changed.success) return firstError(changed.error);
  const saved = await ask<{ goods: Goods }>(
    "post",
    `/${id.parse(goods)}`,
    changed.data,
  );
  return "data" in saved ? { data: saved.data.goods } : saved;
}

export async function deleteGoods(
  goods: string,
): Promise<Outcome<{ can_return: boolean }>> {
  return ask("delete", `/${id.parse(goods)}`);
}

export async function restoreGoods(goods: string): Promise<Outcome<unknown>> {
  return ask("post", `/${id.parse(goods)}/restore`);
}

export async function orderGoods(ids: string[]): Promise<Outcome<unknown>> {
  return ask("post", "/order", { ids: z.array(id).max(1000).parse(ids) });
}

export async function saveDelivery(input: Delivery): Promise<Outcome<unknown>> {
  const delivery = deliveryForm.safeParse(input);
  if (!delivery.success) return firstError(delivery.error);
  return ask("post", "/delivery", delivery.data);
}
