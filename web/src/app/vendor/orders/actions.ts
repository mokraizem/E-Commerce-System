"use server";

import { z } from "zod";
import { askShop } from "@/lib/ask-shop";
import { type Stage, stages } from "@/lib/orders";

const id = z.string().regex(/^[\w-]{1,60}$/);

export const moveOrder = async (order: string, stage: Stage) =>
  askShop("post", `parcels/${id.parse(order)}`, "/vendor/orders", {
    stage: z.enum(stages).parse(stage),
  });
