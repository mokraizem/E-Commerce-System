"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Result } from "@/app/actions";
import { type Answer, backend } from "@/lib/backend";
import { LIMITS } from "@/lib/cash";
import { type Method, methods } from "@/lib/market";
import * as office from "@/lib/office";
import {
  type CustomerQuery,
  type LogQuery,
  MOST,
  type OrderQuery,
  type OrderStage,
  orderStages,
  PAGE,
  type ProductQuery,
  type ShopQuery,
} from "@/lib/office-types";
import { requestReset, TooManyTries, tokenFor, visitShop } from "@/lib/session";
import { awningIds, SIGN_LENGTH } from "@/lib/stalls";

/** The longest line under a product's name. */
const CAPTION = 90;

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

export async function findOrders(query: OrderQuery, limit: number) {
  const input = z
    .object({
      words,
      state: z.enum([...orderStages, "cancelled"]).optional(),
      customer: subject.optional(),
    })
    .parse(query);
  return office.findOrders(input, size.parse(limit));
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
  /** The backend says why in words that are meant for the admin. */
  tells = false,
): Promise<Result> {
  const token = await tokenFor("admin");
  if (!token) return SIGN_IN_AGAIN;
  const answer = await work((method, path, body = {}) =>
    backend[method](path, {
      token,
      body: method === "post" ? body : undefined,
    }),
  );
  if (!answer.ok && tells && answer.status === 400)
    return { error: answer.message };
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

export async function saveShop(
  { id, handle }: { id: string; handle: string },
  form: FormData,
): Promise<Result> {
  const input = shopForm.safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  const { name, about, awning } = input.data;
  return change(
    (send) =>
      // The backend adds these to what the shop already has.
      send("post", at("sellers", id), {
        name,
        // Without it a new name would also change the shop's address.
        handle,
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
  caption: z.string().trim().max(CAPTION, "Keep the caption shorter."),
  about: z.string().trim().max(5000),
});

export async function saveProduct(id: string, form: FormData) {
  const input = productForm.safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  const { name, caption, about } = input.data;
  return change((send) =>
    send("post", at("products", id), {
      title: name,
      subtitle: caption,
      description: about,
    }),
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

// Orders. The backend says in plain words what can't be done and why.

const changeOrder = (id: string, action: string, body?: unknown) =>
  change((send) => send("post", at("orders", id, action), body), "", true);

export async function moveOrder(id: string, to: OrderStage) {
  return changeOrder(id, "/stage", { stage: z.enum(orderStages).parse(to) });
}

export async function chargeOrder(id: string) {
  return changeOrder(id, "/charge");
}

export async function cancelOrder(id: string, reason: string) {
  const input = reasonText.safeParse(reason);
  if (!input.success) return firstError(input.error);
  return changeOrder(id, "/call-off", { reason: input.data });
}

/** `refunded` is what the admin saw as given back so far, so a second click can't pay twice. */
export async function refundOrder(
  id: string,
  input: { amount: string; refunded: number; reason: string },
) {
  const parsed = z
    .object({ amount, refunded: z.number().min(0), reason: reasonText })
    .safeParse(input);
  if (!parsed.success) return firstError(parsed.error);
  return changeOrder(id, "/refund", parsed.data);
}

const line = (what: string) =>
  z.string().trim().min(1, `Fill in the ${what}.`).max(200);
const addressForm = z.object({
  name: line("name"),
  street: line("street"),
  city: line("city"),
  postcode: z.string().trim().max(20),
});

export async function saveAddress(id: string, form: FormData) {
  const input = addressForm.safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  const { name, street, city, postcode } = input.data;
  const [first_name, ...rest] = name.split(/\s+/);
  return changeOrder(id, "", {
    shipping_address: {
      first_name,
      last_name: rest.join(" "),
      address_1: street,
      city,
      postal_code: postcode,
    },
  });
}

// Problems with returns. Both sides read what the admin writes.

async function settle(id: string, action: string, reason: string, more = {}) {
  const input = reasonText.safeParse(reason);
  if (!input.success) return firstError(input.error);
  return change(
    (send) =>
      send("post", at("problems", id, action), { ...more, reason: input.data }),
    "",
    true,
  );
}

export async function decideProblem(
  id: string,
  side: "customer" | "shop",
  reason: string,
) {
  return settle(id, "/decide", reason, {
    side: z.enum(["customer", "shop"]).parse(side),
  });
}

export async function askAboutProblem(id: string, question: string) {
  return settle(id, "/ask", question);
}

// Ways to pay, for the whole market.

export async function stopMethods(off: Method[]) {
  const input = z.array(z.enum(Object.keys(methods) as Method[])).parse(off);
  return change((send) =>
    send("post", "/admin/payment-methods", { off: input }),
  );
}

// Commission on orders that were paid at the door.

const owed = z.number().positive();

/** `amount` is what the admin saw, so a second click can't pay twice. */
export async function confirmCash(shop: string, amount: number) {
  const body = { amount: owed.parse(amount) };
  return change(
    (send) => send("post", at("cash", shop, "/arrived"), body),
    "",
    true,
  );
}

export async function missCash(shop: string) {
  return change((send) => send("post", at("cash", shop, "/missing")), "", true);
}

export async function saveCashRules(limit: number, where: string) {
  const input = z
    .object({
      limit: z.number().int().min(LIMITS.min).max(LIMITS.max),
      where: z.string().trim().max(500),
    })
    .parse({ limit, where });
  return change((send) => send("post", "/admin/cash", input));
}

// Customers.

export async function renameCustomer(id: string, form: FormData) {
  const input = line("name").safeParse(form.get("name"));
  if (!input.success) return firstError(input.error);
  const [first_name, ...rest] = input.data.split(/\s+/);
  return change((send) =>
    send("post", at("customers", id), {
      first_name,
      last_name: rest.join(" "),
    }),
  );
}

export async function deleteCustomer(id: string) {
  return change((send) => send("delete", at("customers", id)));
}

export async function sendPasswordLink(email: string): Promise<Result> {
  if (!(await tokenFor("admin"))) return SIGN_IN_AGAIN;
  try {
    await requestReset("customer", z.email().parse(email));
  } catch (error) {
    if (error instanceof TooManyTries) return { error: error.message };
    throw error;
  }
}

// Admins.

export async function inviteAdmin(form: FormData): Promise<Result> {
  const input = z
    .email("Enter a full email address, like name@example.com.")
    .trim()
    .toLowerCase()
    .safeParse(form.get("email"));
  if (!input.success) return firstError(input.error);
  return change(
    (send) => send("post", "/admin/invites", { email: input.data }),
    "This person is already an admin, or was already asked.",
  );
}

export async function withdrawInvite(id: string) {
  return change((send) => send("delete", at("invites", id)));
}

export async function removeAdmin(id: string) {
  return change((send) => send("delete", at("users", id)));
}

/** Opens the shop's own pages, as its vendor sees them. */
export async function workInShop(
  id: string,
  page: "products" | "orders" | "payments" | "returns" | "messages",
) {
  if (!(await tokenFor("admin"))) return SIGN_IN_AGAIN;
  await visitShop(z.string().max(100).parse(id));
  const pages = ["products", "orders", "payments", "returns", "messages"];
  redirect(`/vendor/${z.enum(pages).parse(page)}`);
}
