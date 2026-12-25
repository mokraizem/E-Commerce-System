"use server";

import { z } from "zod";
import { askAsCustomer } from "@/lib/ask-as-customer";
import { NOTE_LENGTH, type ReasonId, reasons } from "@/lib/returns";

const id = z.string().regex(/^[\w-]{1,60}$/);

/** The customer says whether a parcel is at the door. */
export const setArrived = async (order: string, arrived: boolean) =>
  askAsCustomer(`parcels/${id.parse(order)}`, {
    arrived: z.boolean().parse(arrived),
  });

const things = z
  .array(
    z.object({
      id,
      count: z.number().int().min(1),
      reason: z.enum(Object.keys(reasons) as ReasonId[]),
      note: z.string().trim().max(NOTE_LENGTH),
      photo: z.string().max(500).nullable(),
    }),
  )
  .min(1);

export const startReturn = async (
  order: string,
  items: z.infer<typeof things>,
) =>
  askAsCustomer<{ id: string }>("returns", {
    order: id.parse(order),
    items: things.parse(items),
  });

export const moveReturn = async (box: string, to: "packed" | "sent" | "kept") =>
  askAsCustomer(
    `returns/${id.parse(box)}`,
    { to: z.enum(["packed", "sent", "kept"]).parse(to) },
    to !== "kept",
  );

export async function askMarket(box: string, reason: string) {
  const text = z.string().trim().max(500).parse(reason);
  return text
    ? askAsCustomer(`returns/${id.parse(box)}/market`, { reason: text })
    : { error: "Say what happened, so we can decide." };
}
