"use server";

import { z } from "zod";
import { askShop } from "@/lib/ask-shop";
import { type Stage, stages } from "@/lib/orders";

const id = z.string().regex(/^[\w-]{1,60}$/);

/** The courier brought the money, or the parcel. */
export const settleCash = async (order: string, got: boolean) =>
  askShop("post", `parcels/${id.parse(order)}/cash`, "/vendor/orders", {
    got: z.boolean().parse(got),
  });

export const moveOrder = async (order: string, stage: Stage) =>
  askShop("post", `parcels/${id.parse(order)}`, "/vendor/orders", {
    stage: z.enum(stages).parse(stage),
  });
