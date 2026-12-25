"use server";

import { z } from "zod";
import { askShop } from "@/lib/ask-shop";
import { type Method, methods } from "@/lib/market";

const wanted = z.array(z.enum(Object.keys(methods) as Method[])).max(3);

/** The amount is what the vendor saw, so a sale in between isn't paid by mistake. */
export const saySent = async (amount: number) =>
  askShop("post", "cash", "/vendor/payments", {
    amount: z.number().positive().parse(amount),
  });

export const takeBackSent = async () =>
  askShop("post", "cash/unsent", "/vendor/payments", {});

export const saveMethods = async (on: Method[]) =>
  askShop("post", "payments", "/vendor/payments", {
    methods: wanted.parse(on),
  });
