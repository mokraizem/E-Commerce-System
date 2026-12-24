"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { Result } from "@/app/actions";
import { type Answer, backend } from "@/lib/backend";
import * as office from "@/lib/office";
import {
  type CustomerQuery,
  type LogQuery,
  MOST,
  PAGE,
  type ProductQuery,
  type ShopQuery,
} from "@/lib/office-types";
import { tokenFor } from "@/lib/session";
import { awningIds, SIGN_LENGTH } from "@/lib/stalls";

const LATER = { error: "Something went wrong on our side. Try again." };
const SIGN_IN_AGAIN = { error: "You were signed out. Sign in again." };

// The lists. Reading fails for anyone who isn't an admin, because the backend refuses them.

const size = z.number().int().min(PAGE).max(200).catch(PAGE);
const words = z.string().trim().max(100);
const subject = z.object({ id: z.string(), name: z.string() });

export async function findShops(query: ShopQuery, limit: number) {
  const input = z
    .object({
      words,
      status: z.enum(["open", "paused", "waiting"]).optional(),
      sort: z.enum(["new", "name"]),
    })
    .parse(query);
  return office.findShops(input, size.parse(limit));
}

export async function findProducts(query: ProductQuery, limit: number) {
  const input = z
    .object({ words, shop: subject.optional(), hidden: z.boolean() })
    .parse(query);
  return office.findProducts(input, size.parse(limit));
}

export async function findCustomers(query: CustomerQuery, limit: number) {
  const input = z.object({ words, blocked: z.boolean() }).parse(query);
  return office.findCustomers(input, size.parse(limit));
}

export async function findLog(query: LogQuery, limit: number) {
  const input = z
    .object({
      subject: subject.optional(),
    })
    .parse(query);
  return office.getLog(input, Math.min(100, size.parse(limit)));
}

// The changes. The backend writes each one into the log.

type Send = (
  method: "post" | "delete",
  path: string,
  body?: unknown,
) => Promise<Answer<unknown>>;

/** Runs a change as the admin who asks for it, and brings the page up to date. */
async function change(
  work: (send: Send) => Promise<Answer<unknown>>,
  exists = "That name is already taken.",
): Promise<Result> {
  const token = await tokenFor("admin");
  if (!token) return SIGN_IN_AGAIN;
  const answer = await work((method, path, body = {}) =>
    backend[method](path, {
      token,
      body: method === "post" ? body : undefined,
    }),
  );
  if (!answer.ok)
    return /exist/i.test(answer.message) ? { error: exists } : LATER;
  refresh();
}

const at = (kind: string, id: string, action = "") =>
  `/admin/${kind}/${encodeURIComponent(id)}${action}`;

const firstError = (error: z.ZodError) => ({
  error: error.issues[0]?.message ?? "Check the form.",
});

const reasonText = z
  .string()
  .trim()
  .min(1, "Give a reason. They will read it.")
  .max(500, "Keep it under 500 characters.");

/** For the changes that someone has to be told the reason of. */
async function withReason(path: string, reason: string) {
  const input = reasonText.safeParse(reason);
  if (!input.success) return firstError(input.error);
  return change((send) => send("post", path, { reason: input.data }));
}

export async function pauseShop(id: string, reason: string) {
  return withReason(at("sellers", id, "/suspend"), reason);
}

export async function openShop(id: string) {
  return change((send) => send("post", at("sellers", id, "/unsuspend")));
}

const shopForm = z.object({
  name: z.string().trim().min(1, "The shop needs a name.").max(SIGN_LENGTH),
  about: z.string().trim().max(500),
  awning: z.enum(awningIds),
});

export async function saveShop(id: string, form: FormData): Promise<Result> {
  const input = shopForm.safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  const { name, about, awning } = input.data;
  return change(
    (send) =>
      // The backend adds these to what the shop already has.
      send("post", at("sellers", id), {
        name,
        description: about,
        metadata: { awning },
      }),
    "Another shop has that name.",
  );
}

export async function hideProduct(id: string, reason: string) {
  return withReason(at("products", id, "/hide"), reason);
}

export async function showProduct(id: string) {
  return change((send) => send("post", at("products", id, "/show")));
}

export async function deleteProduct(id: string) {
  return change((send) => send("delete", at("products", id)));
}

const productForm = z.object({
  name: z.string().trim().min(1, "The product needs a name.").max(120),
  about: z.string().trim().max(5000),
});

export async function saveProduct(id: string, form: FormData) {
  const input = productForm.safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  const { name, about } = input.data;
  return change((send) =>
    send("post", at("products", id), { title: name, description: about }),
  );
}

const amount = z
  .string()
  .trim()
  .regex(/^\d{1,7}([.,]\d{1,2})?$/, "Write a price like 24 or 24.50.")
  .transform((text) => Number(text.replace(",", ".")))
  .refine((price) => price > 0, "The price must be more than zero.");

export async function savePrice(offer: string, form: FormData) {
  const input = amount.safeParse(form.get("price"));
  if (!input.success) return firstError(input.error);
  return change((send) =>
    send("post", at("offers", offer, "/price"), { price: input.data }),
  );
}

export async function blockCustomer(id: string, reason: string) {
  return withReason(at("customers", id, "/block"), reason);
}

export async function unblockCustomer(id: string) {
  return change((send) => send("post", at("customers", id, "/unblock")));
}

const percentage = z.number().int().min(0).max(MOST);

/** The rate for everything that has no rate of its own. */
export async function setUsualRate(value: number) {
  const input = percentage.parse(value);
  const rates = await office.getRates();
  const rate = rates.find((r) => r.is_default);
  if (!rate) return LATER;
  return change((send) =>
    send("post", at("commission-rates", rate.id), { value: input }),
  );
}

/** Without a value, the category goes back to the usual rate. */
export async function setCategoryRate(
  category: { id: string; name: string },
  value?: number,
) {
  const input = percentage.optional().parse(value);
  const old = office.rateOf(await office.getRates(), category.id);
  if (input === undefined && !old) return;
  return change((send) => {
    if (old && input === undefined)
      return send("delete", at("commission-rates", old.id));
    if (old)
      return send("post", at("commission-rates", old.id), { value: input });
    return send("post", "/admin/commission-rates", {
      name: category.name,
      code: `category-${category.id}`,
      type: "percentage",
      value: input,
      rules: [{ reference: "product_category", reference_id: category.id }],
    });
  });
}

const categoryName = z
  .string()
  .trim()
  .min(1, "Give the category a name.")
  .max(40, "Keep the name under 40 characters.");

export async function addCategory(form: FormData): Promise<Result> {
  const input = categoryName.safeParse(form.get("name"));
  if (!input.success) return firstError(input.error);
  return change(
    (send) =>
      send("post", "/admin/product-categories", {
        name: input.data,
        is_active: true,
      }),
    "There is already a category with that name.",
  );
}

export async function changeCategory(
  id: string,
  update: { name?: string; shown?: boolean; place?: number },
) {
  const input = z
    .object({
      name: categoryName.optional(),
      shown: z.boolean().optional(),
      place: z.number().int().min(0).optional(),
    })
    .safeParse(update);
  if (!input.success) return firstError(input.error);
  const { name, shown, place } = input.data;
  return change((send) =>
    send("post", at("product-categories", id), {
      name,
      is_active: shown,
      rank: place,
    }),
  );
}
