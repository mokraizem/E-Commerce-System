import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { type Answer, backend } from "./backend";
import type { AwningId } from "./stalls";

export type Role = "customer" | "vendor" | "admin";

export type VendorShop = {
  id: string;
  name: string;
  /** The name in its address. */
  handle: string;
  about: string;
  awning: AwningId;
  sells: string[];
  /** The vendor closed it for a while. */
  closed: boolean;
  status: "waiting" | "declined" | "open" | "paused";
  /** Why an admin declined or paused it. */
  reason: string;
};

export type Viewer = {
  /** The same for one email address, whether they shop or sell. */
  id: string;
} & (
  | {
      role: "customer";
      name: string;
      email: string;
      /** The ids of shops they follow. */
      follows: string[];
    }
  | { role: "vendor"; name: string; email: string; shop?: VendorShop }
  | { role: "admin"; email: string }
);

/** Only visitors and customers have a bag. A vendor runs a shop, and an admin runs the market. */
export const canShop = (viewer: Viewer | null | undefined) =>
  !viewer || viewer.role === "customer";

/** What the backend calls each role. */
const actors = { customer: "customer", vendor: "member", admin: "user" };

type Claims = {
  actor_id: string;
  actor_type: string;
  auth_identity_id: string;
  app_metadata?: Record<string, string | undefined>;
};
type Session = { token: string; email: string; name: string };

const COOKIE = "session";
const SHOP_COOKIE = "office-shop";
const ONE_DAY = 60 * 60 * 24;

/** Only to know what to ask for. The backend checks the signature on every request. */
function claimsOf<T = Claims>(token: string): T {
  return JSON.parse(
    Buffer.from(token.split(".")[1] ?? "", "base64url").toString(),
  );
}

export async function readSession(): Promise<Session | undefined> {
  const value = (await cookies()).get(COOKIE)?.value;
  try {
    return value ? JSON.parse(value) : undefined;
  } catch {
    return undefined;
  }
}

export async function saveSession(session: Session) {
  (await cookies()).set(COOKIE, JSON.stringify(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: ONE_DAY,
  });
}

export async function endSession() {
  const all = await cookies();
  all.delete(COOKIE);
  all.delete(SHOP_COOKIE);
}

/** The shop that an admin is working in. The backend checks that they are an admin. */
export const readVisitedShop = async () =>
  (await cookies()).get(SHOP_COOKIE)?.value;

export async function visitShop(id: string) {
  (await cookies()).set(SHOP_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: ONE_DAY,
  });
}

/** Someone tried too often. The message is for them. */
export class TooManyTries extends Error {}

/** Everything that the backend counts, so nobody can keep guessing passwords. */
async function tryAuth<T>(path: string, body: unknown): Promise<Answer<T>> {
  // Vercel writes this header itself, so a visitor can't choose it.
  const visitor = (await headers()).get("x-real-ip") ?? undefined;
  const answer = await backend.post<T>(`/auth/${path}`, { body, visitor });
  if (!answer.ok && answer.status === 429)
    throw new TooManyTries(answer.message);
  return answer;
}

/** Returns a token, or nothing when these details don't open an account of this role. */
export async function authenticate(
  role: Role,
  email: string,
  password: string,
): Promise<{ token: string; claims: Claims } | undefined> {
  const answer = await tryAuth<{ token: string }>(`${actors[role]}/emailpass`, {
    email,
    password,
  });
  if (!answer.ok) return;
  const { token } = answer.data;
  const claims = claimsOf(token);
  // Admins have their own page. Elsewhere their details count as wrong.
  if (role !== "admin" && claims.app_metadata?.user_id) return;
  return { token, claims };
}

/** What to tell someone whose email is an account of the other kind. They gave the right password, so this gives nothing away. */
export function otherRole(role: Role, { app_metadata = {} }: Claims) {
  const { customer_id, member_id, role: meant } = app_metadata;
  // An account from before this rule can be both. Then it is the shop's.
  const isShop = !!member_id || (!customer_id && meant === actors.vendor);
  const isCustomer = !isShop && (!!customer_id || meant === actors.customer);
  if (role === "customer" && isShop)
    return "This email belongs to a shop. Sign in as a vendor.";
  if (role === "vendor" && isCustomer)
    return "This email belongs to a customer. A shop needs another one.";
}

/** Returns a token for a new account, or nothing when the email is taken. */
export async function register(role: Role, email: string, password: string) {
  const answer = await tryAuth<{ token: string }>(
    `${actors[role]}/emailpass/register`,
    { email, password },
  );
  return answer.ok ? answer.data.token : undefined;
}

/** Emails a link to choose a new password, if there is such an account. */
export async function requestReset(role: "customer" | "vendor", email: string) {
  await tryAuth(`${actors[role]}/emailpass/reset-password`, {
    identifier: email,
  });
}

/** Returns whose password changed, or nothing when the link is no longer good. */
export async function resetPassword(token: string, password: string) {
  let claims: { actor_type?: string; entity_id?: string };
  try {
    claims = claimsOf<typeof claims>(token);
  } catch {
    return;
  }
  const { actor_type, entity_id: email } = claims;
  const role = actor_type === actors.vendor ? "vendor" : "customer";
  const answer = await backend.post(`/auth/${actors[role]}/emailpass/update`, {
    token,
    body: { password },
  });
  return answer.ok && email ? ({ role, email } as const) : undefined;
}

export type SellerAnswer = {
  id: string;
  name: string;
  handle: string;
  description: string | null;
  status: "open" | "pending_approval" | "suspended";
  status_reason: string | null;
  metadata: {
    awning?: AwningId;
    sells?: string[];
    closed?: boolean;
  } | null;
};

export function toShop(seller: SellerAnswer): VendorShop {
  const waiting = seller.status_reason ? "declined" : "waiting";
  return {
    id: seller.id,
    name: seller.name,
    handle: seller.handle,
    about: seller.description ?? "",
    awning: seller.metadata?.awning ?? "sap",
    sells: seller.metadata?.sells ?? [],
    closed: seller.metadata?.closed === true,
    status: { open: "open", pending_approval: waiting, suspended: "paused" }[
      seller.status
    ] as VendorShop["status"],
    reason: seller.status_reason ?? "",
  };
}

/** Who is looking at the page. Asked once per request, and always answered by the backend. */
export const getViewer = cache(() =>
  // Without the backend nobody can prove who they are.
  findViewer().catch(() => null),
);

async function findViewer(): Promise<Viewer | null> {
  const session = await readSession();
  if (!session) return null;
  const { token, email, name } = session;

  const { actor_type, auth_identity_id: id } = claimsOf(token);
  switch (actor_type) {
    case actors.customer: {
      const answer = await backend.get<{
        customer: {
          first_name: string;
          metadata: { follows?: string[] } | null;
        };
      }>("/store/customers/me", { token });
      if (!answer.ok) return null;
      const { first_name, metadata } = answer.data.customer;
      const follows = metadata?.follows ?? [];
      return { id, role: "customer", email, name: first_name, follows };
    }
    case actors.vendor: {
      const answer = await backend.get<{
        seller_members: { seller: SellerAnswer }[];
      }>("/vendor/sellers", { token });
      if (!answer.ok) return null;
      const seller = answer.data.seller_members[0]?.seller;
      return {
        id,
        role: "vendor",
        email,
        name,
        shop: seller && toShop(seller),
      };
    }
    case actors.admin: {
      const answer = await backend.get("/admin/users/me", { token });
      return answer.ok ? { id, role: "admin", email } : null;
    }
    default:
      return null;
  }
}

/** Why an admin blocked this customer, or nothing. */
export async function whyBlocked(token: string) {
  const answer = await backend.get("/store/customers/me", { token });
  return !answer.ok && answer.status === 403 ? answer.message : undefined;
}

/** The token of someone who has this role right now, for the actions only they may take. */
export async function tokenFor(role: Role) {
  const [viewer, session] = await Promise.all([getViewer(), readSession()]);
  return viewer?.role === role ? session?.token : undefined;
}
