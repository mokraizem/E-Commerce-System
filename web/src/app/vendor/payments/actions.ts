"use server";

import { z } from "zod";
import { askShop } from "@/lib/ask-shop";
import { type Method, methods } from "@/lib/market";

const wanted = z.array(z.enum(Object.keys(methods) as Method[])).max(3);

export const saveMethods = async (on: Method[]) =>
  askShop("post", "payments", "/vendor/payments", {
    methods: wanted.parse(on),
  });
