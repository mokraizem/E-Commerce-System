import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";

type Roles = Record<string, string | null | undefined>;
type Asked = MedusaRequest & {
  auth_context?: { auth_identity_id?: string; app_metadata?: Roles };
};

const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

/** What an account that isn't a customer's hears when it tries to be one. */
const TAKEN = {
  member_id: "This email belongs to a shop. Sign in as a vendor.",
  user_id: "This email belongs to an admin.",
  customer_id: "This email belongs to a customer. Use another one for a shop.",
};
type Id = keyof typeof TAKEN;

/** Capital letters don't make another email address. */
export function lowerEmails(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  for (const field of ["email", "identifier", "member_email"])
    if (typeof body[field] === "string")
      body[field] = body[field].trim().toLowerCase();
  next();
}

const db = (req: MedusaRequest) =>
  req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);

/** Does this before an answer without an error goes out. */
function beforeAnswer(
  res: MedusaResponse,
  next: MedusaNextFunction,
  work: (body: { token?: string }) => Promise<unknown>,
) {
  const answer = res.json.bind(res);
  res.json = (body?: { token?: string }) => {
    if (res.statusCode >= 300) return answer(body);
    work(body ?? {}).then(() => answer(body), next);
    return res;
  };
}

/** Writes down what a new account is for, until it has a customer or a shop to tell by. */
export function rememberRole(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const role = req.originalUrl.split("/")[2];
  if (role === "customer" || role === "member")
    beforeAnswer(res, next, async ({ token }) => {
      if (!token) return;
      await db(req).raw(
        "update auth_identity set app_metadata = coalesce(app_metadata, '{}') || jsonb_build_object('role', ?::text) where id = ?",
        [role, accountOf(token)],
      );
    });
  next();
}

const accountOf = (token: string): string =>
  JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString())
    .auth_identity_id;

/** One email is one account. A customer can't open a shop with it, and a vendor or an admin can't shop with it. */
export const onlyFor =
  (role: "customer" | "member") =>
  async (req: Asked, res: MedusaResponse, next: MedusaNextFunction) => {
    const id = req.auth_context?.auth_identity_id;
    if (!id) return next();
    const { data } = await req.scope
      .resolve(ContainerRegistrationKeys.QUERY)
      .graph({
        entity: "auth_identity",
        fields: ["app_metadata"],
        filters: { id },
      });
    const roles = (data[0]?.app_metadata ?? {}) as Roles;
    const others = (Object.keys(TAKEN) as Id[]).filter(
      (other) => other !== `${role}_id`,
    );
    const other =
      others.find((other) => roles[other]) ??
      others.find((other) => roles.role && `${roles.role}_id` === other);
    if (other) return next(refuse(TAKEN[other]));
    // Medusa keeps the login of a deleted customer if anything else is written there, and then the email isn't free again.
    beforeAnswer(res, next, () =>
      db(req).raw(
        "update auth_identity set app_metadata = app_metadata - 'role' where id = ?",
        [id],
      ),
    );
    next();
  };

/** Accounts from before this rule can be both. Then they are the shop's. */
export const isShops = (req: Asked) =>
  req.auth_context?.app_metadata?.member_id
    ? new MedusaError(MedusaError.Types.FORBIDDEN, TAKEN.member_id)
    : undefined;
