"use server";

import { z } from "zod";
import { askAsCustomer } from "@/lib/ask-as-customer";
import { askShop } from "@/lib/ask-shop";
import { MESSAGE_LENGTH, MOST_ANSWERS } from "@/lib/messages";

const name = z.string().regex(/^[\w-]{1,100}$/);
const text = z
  .string()
  .trim()
  .max(MESSAGE_LENGTH, "Keep it under 1,000 characters.");
const message = z
  .object({ text, thing: z.string().max(100).optional() })
  .refine((m) => m.text || m.thing, "Write your message first.");

type Message = z.infer<typeof message>;
type Sent = Promise<{ error?: string }>;

const page = "/vendor/messages";

/** From a customer to a shop, by the name in the shop's address. */
export async function writeToShop(shop: string, input: Message): Sent {
  const parsed = message.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  return askAsCustomer(`messages/${name.parse(shop)}`, parsed.data);
}

export async function writeToCustomer(customer: string, input: Message): Sent {
  const parsed = message.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  return askShop("post", `messages/${name.parse(customer)}`, page, parsed.data);
}

export const sawShop = async (shop: string) =>
  askAsCustomer(`messages/${name.parse(shop)}/seen`, {});

export const sawCustomer = async (customer: string) =>
  askShop("post", `messages/${name.parse(customer)}/seen`, page, {});

/** The answers a shop keeps to use again. */
export const keepAnswers = async (answers: string[]): Sent =>
  askShop("post", "answers", page, {
    answers: z.array(text.min(1)).max(MOST_ANSWERS).parse(answers),
  });
