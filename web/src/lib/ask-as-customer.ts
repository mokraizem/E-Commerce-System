import "server-only";
import { refresh } from "next/cache";
import type { Outcome } from "./ask-shop";
import { backend } from "./backend";
import { tokenFor } from "./session";

const LATER = { error: "Something went wrong on our side. Try again." };
const SIGN_IN_AGAIN = { error: "You were signed out. Sign in again." };

/** Changes something of the customer who is looking, and brings the page up to date. */
export async function askAsCustomer<T>(
  path: string,
  body: unknown,
  /** False when the page is about something that is gone now. */
  stays = true,
): Promise<Outcome<T>> {
  const token = await tokenFor("customer");
  if (!token) return SIGN_IN_AGAIN;
  const answer = await backend.post<T>(`/storefront/${path}`, { token, body });
  if (answer.ok) {
    if (stays) refresh();
    return { data: answer.data };
  }
  // What can't be done, it says in words that are meant for the customer.
  return answer.status === 400 && answer.message
    ? { error: answer.message }
    : LATER;
}
