"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { backend } from "@/lib/backend";
import { tokenFor } from "@/lib/session";

const name = z.string().trim().min(1, "Enter your name.").max(80);

/** Changes how the market and the shops call this customer. */
export async function saveName(text: string): Promise<{ error?: string }> {
  const input = name.safeParse(text);
  if (!input.success) return { error: input.error.issues[0]?.message };
  const token = await tokenFor("customer");
  if (!token) return { error: "You were signed out. Sign in again." };
  const answer = await backend.post("/store/customers/me", {
    token,
    body: { first_name: input.data, last_name: "" },
  });
  if (!answer.ok)
    return { error: "Something went wrong on our side. Try again." };
  refresh();
  return {};
}
