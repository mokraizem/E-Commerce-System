"use server";

import { z } from "zod";
import { askShop } from "@/lib/ask-shop";
import { FEWEST_DAYS, MOST_DAYS } from "@/lib/returns";

type Done = Promise<{ error?: string }>;

const page = "/vendor/returns";
const id = z.string().regex(/^[\w-]{1,60}$/);

export const receiveBox = async (box: string): Done =>
  askShop("post", `boxes/${id.parse(box)}/here`, page, {});

/** Gives the money back. What goes back on the counter can be sold again. */
export const settleBox = async (
  box: string,
  places: Record<string, "sell" | "aside">,
): Done =>
  askShop("post", `boxes/${id.parse(box)}/settle`, page, {
    places: z.record(id, z.enum(["sell", "aside"])).parse(places),
  });

/** Asks the market to decide, or answers what it asked. */
export async function disputeBox(box: string, reason: string): Done {
  const text = z.string().trim().max(500).parse(reason);
  if (!text) return { error: "Write what you found first." };
  return askShop("post", `boxes/${id.parse(box)}/dispute`, page, {
    reason: text,
  });
}

const rules = z.object({
  days: z.number().int().min(FEWEST_DAYS).max(MOST_DAYS),
  address: z
    .string()
    .trim()
    .min(1, "Write where the boxes should go.")
    .max(300, "Keep the address under 300 characters."),
});

export async function saveRules(input: z.infer<typeof rules>): Done {
  const parsed = rules.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  return askShop("post", "boxes/rules", page, parsed.data);
}
