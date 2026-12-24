"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { backend } from "@/lib/backend";
import {
  authenticate,
  endSession,
  getViewer,
  readSession,
  register,
  requestReset,
  resetPassword,
  saveSession,
  tokenFor,
} from "@/lib/session";
import { searchProducts } from "@/lib/shops";
import { awningIds, categories, SIGN_LENGTH } from "@/lib/stalls";

export type Result = { error: string } | undefined;

const WRONG = { error: "The email or password is wrong." };
const OLD_LINK = {
  error: "This link is too old or was already used. Ask for a new one.",
};
const TAKEN = { error: "That email already has an account. Sign in instead." };
const LATER = { error: "Something went wrong on our side. Try again." };
const SIGN_IN_AGAIN = { error: "You were signed out. Sign in again." };

const email = z
  .email("Enter a full email address, like name@example.com.")
  .trim()
  .toLowerCase();
const newPassword = z
  .string()
  .min(8, "Use at least 8 characters for the password.")
  .max(200);
const signInForm = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});
const signUpForm = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email,
  password: newPassword,
});

/** The first thing to fix, in the order of the form. */
function firstError(error: z.ZodError): { error: string } {
  return { error: error.issues[0]?.message ?? "Check the form." };
}

async function signIn(role: "customer" | "vendor" | "admin", form: FormData) {
  const input = signInForm.safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  const { email, password } = input.data;
  const found = await authenticate(role, email, password);
  // A vendor can sign in without a shop, and then opens one.
  if (!found || (role !== "vendor" && !found.claims.actor_id)) return WRONG;
  await saveSession({ token: found.token, email, name: "" });
}

async function signUp(role: "customer" | "vendor", form: FormData) {
  const input = signUpForm.safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  const { name, email, password } = input.data;

  // One person can be both customer and vendor, with the same email and password.
  let token = await register(role, email, password);
  token ??= (await authenticate(role, email, password))?.token;
  if (!token) return TAKEN;

  if (role === "customer") {
    await backend.post("/store/customers", {
      token,
      body: { email, first_name: name },
    });
    const found = await authenticate(role, email, password);
    if (!found?.claims.actor_id) return LATER;
    token = found.token;
  }
  await saveSession({ token, email, name });
}

/** For the window: signs in and stays on the page. */
export async function signInHere(form: FormData): Promise<Result> {
  return signIn("customer", form);
}

export async function signUpHere(form: FormData): Promise<Result> {
  return signUp("customer", form);
}

export async function signInCustomer(form: FormData): Promise<Result> {
  return (await signIn("customer", form)) ?? redirect("/account");
}

export async function signInVendor(form: FormData): Promise<Result> {
  return (await signIn("vendor", form)) ?? redirect("/vendor");
}

export async function signUpCustomer(form: FormData): Promise<Result> {
  return (await signUp("customer", form)) ?? redirect("/account");
}

export async function signUpVendor(form: FormData): Promise<Result> {
  return (await signUp("vendor", form)) ?? redirect("/vendor");
}

export async function signInAdmin(form: FormData): Promise<Result> {
  return signIn("admin", form);
}

/** Always answers the same, so nobody can find out who has an account. */
export async function sendResetLink(
  as: "customer" | "vendor",
  form: FormData,
): Promise<Result> {
  const input = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  await requestReset(as === "vendor" ? "vendor" : "customer", input.data.email);
}

/** Saves a new password with the token from the email, and signs in. */
export async function savePassword(
  token: string,
  form: FormData,
): Promise<Result> {
  const input = z
    .object({ password: newPassword })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return firstError(input.error);
  const { password } = input.data;
  const owner = await resetPassword(z.string().parse(token), password);
  if (!owner) return OLD_LINK;
  const found = await authenticate(owner.role, owner.email, password);
  if (!found) return OLD_LINK;
  await saveSession({ token: found.token, email: owner.email, name: "" });
  redirect(owner.role === "vendor" ? "/vendor" : "/account");
}

export async function signOut() {
  await endSession();
  redirect("/");
}

const shopForm = z.object({
  owner: z.string().trim().max(80).optional(),
  name: z
    .string()
    .trim()
    .min(1, "Give your shop a name first.")
    .max(SIGN_LENGTH),
  awning: z.enum(awningIds),
  sells: z
    .array(z.enum(categories))
    .min(1, "Pick at least one thing you sell."),
  about: z
    .string()
    .trim()
    .min(1, "Tell us what you will sell, so we can check it.")
    .max(500),
});

/** Sends a new shop for approval, or changes one that is still waiting. */
export async function sendShop(form: FormData): Promise<Result> {
  const input = shopForm.safeParse({
    ...Object.fromEntries(form),
    sells: form.getAll("sells"),
  });
  if (!input.success) return firstError(input.error);
  const { owner, name, awning, sells, about } = input.data;

  const [viewer, session] = await Promise.all([getViewer(), readSession()]);
  if (viewer?.role !== "vendor" || !session) return SIGN_IN_AGAIN;
  const { token, email } = session;
  const details = { name, description: about, metadata: { awning, sells } };

  const { shop } = viewer;
  const answer = shop
    ? await backend.post("/vendor/sellers/me", {
        token,
        shop: shop.id,
        body: details,
      })
    : await backend.post("/vendor/sellers", {
        token,
        body: {
          ...details,
          email,
          member_email: email,
          first_name: owner || session.name,
          currency_code: "usd",
        },
      });
  if (!answer.ok) {
    return /exist/i.test(answer.message)
      ? { error: "Another shop has that name. Try a different one." }
      : LATER;
  }

  if (shop?.status === "declined") {
    await backend.post("/vendor/application", { token, shop: shop.id });
  }
  if (!shop) {
    // The account is a vendor from now on, and only a new token says so.
    const renewed = await backend.post<{ token: string }>(
      "/auth/token/refresh",
      { token },
    );
    if (renewed.ok)
      await saveSession({ ...session, token: renewed.data.token });
  }
  refresh();
}

export async function approveShop(id: string): Promise<Result> {
  const token = await tokenFor("admin");
  if (!token) return SIGN_IN_AGAIN;
  const answer = await backend.post(
    `/admin/sellers/${encodeURIComponent(id)}/approve`,
    { token, body: {} },
  );
  if (!answer.ok) return LATER;
  refresh();
}

export async function declineShop(id: string, reason: string): Promise<Result> {
  const token = await tokenFor("admin");
  if (!token) return SIGN_IN_AGAIN;
  const input = z
    .string()
    .trim()
    .min(1, "Give a reason, so they know what to change.")
    .max(500, "Keep it under 500 characters.")
    .safeParse(reason);
  if (!input.success) return firstError(input.error);
  const answer = await backend.post(
    `/admin/applications/${encodeURIComponent(id)}/decline`,
    { token, body: { reason: input.data } },
  );
  if (!answer.ok) return LATER;
  refresh();
}

/** For the search field. Shows at most eight products. */
export async function findProducts(words: string) {
  const text = String(words).trim().slice(0, 60);
  return text.length < 2 ? [] : searchProducts(text).catch(() => []);
}
