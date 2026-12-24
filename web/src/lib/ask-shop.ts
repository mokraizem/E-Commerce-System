import "server-only";
import { revalidatePath } from "next/cache";
import { type Answer, backend } from "./backend";
import { findOwnShop } from "./own-shop";

export type Failed = { error: string };
/** What was asked for, or the first thing to fix. */
export type Outcome<T> = Failed | { error?: undefined; data: T };

const LATER = { error: "Something went wrong on our side. Try again." };
const NO_SHOP = {
  error: "You were signed out, or your shop is paused. Open My shop to see.",
};

/** Changes something in the vendor's own shop, and in every page under `page` that shows it. */
export async function askShop<T>(
  method: "post" | "delete",
  path: string,
  page: string,
  body?: unknown,
): Promise<Outcome<T>> {
  const own = await findOwnShop();
  if (!own) return NO_SHOP;
  const answer: Answer<T> = await backend[method]<T>(`/vendor/${path}`, {
    ...own.as,
    body,
  });
  if (answer.ok) {
    // Going back in the browser must not show the old list.
    revalidatePath(page, "layout");
    return { data: answer.data };
  }
  if (answer.status === 401 || answer.status === 403) return NO_SHOP;
  if (answer.status >= 500 || !answer.message) return LATER;
  // It says why in words that are meant for the vendor.
  return { error: answer.message };
}
