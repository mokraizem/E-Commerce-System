"use server";

import { z } from "zod";
import { askShop, type Failed } from "@/lib/ask-shop";
import { findOwnShop } from "@/lib/own-shop";
import { type AwningId, awningIds, SIGN_LENGTH } from "@/lib/stalls";

// The backend adds these to what the shop already has.
const save = async (change: object): Promise<Failed | undefined> => {
  const { error } = await askShop("post", "sellers/me", "/vendor", change);
  if (error) return { error };
};

const sign = z.string().trim().min(1).max(SIGN_LENGTH);

export async function saveName(written: string) {
  const name = sign.safeParse(written);
  if (!name.success) return { error: "Give your shop a name first." };
  const own = await findOwnShop();
  const failed = await save({
    name: name.data,
    // Without it a new name would also change the shop's address, and links to it would stop working.
    handle: own?.shop.handle,
  });
  return failed && /exist/i.test(failed.error)
    ? { error: "Another shop has that name. Try a different one." }
    : failed;
}

export const saveAwning = async (awning: AwningId) =>
  save({ metadata: { awning: z.enum(awningIds).parse(awning) } });

export const saveClosed = async (closed: boolean) =>
  save({ metadata: { closed: z.boolean().parse(closed) } });
