import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { officeOf } from "./holds";
import { money } from "./money";

/** What the first part of an admin address is about, and what the admin calls it. */
const subjects: Record<
  string,
  { entity: string; name: string; before?: string }
> = {
  sellers: { entity: "seller", name: "name" },
  applications: { entity: "seller", name: "name" },
  products: { entity: "product", name: "title" },
  offers: { entity: "offer", name: "product.title" },
  customers: { entity: "customer", name: "email" },
  "product-categories": { entity: "product_category", name: "name" },
  "commission-rates": { entity: "commission_rate", name: "name" },
  orders: { entity: "order", name: "display_id", before: "Order " },
  shops: { entity: "seller", name: "name" },
  goods: { entity: "offer", name: "product.title" },
  parcels: { entity: "order", name: "display_id", before: "Order " },
  cash: { entity: "seller", name: "name" },
  boxes: { entity: "parcel_return", name: "number", before: "Return " },
  problems: { entity: "parcel_return", name: "number", before: "Return " },
  users: { entity: "user", name: "email" },
  invites: { entity: "invite", name: "email" },
};

/** Photos and 3D files are part of the product that is saved right after them. Accepting an invite is no admin's doing, and reading changes nothing. */
const quiet = /^(uploads|invites\/accept|shops\/[^/]+\/(models|messages\/[^/]+\/seen))/;

const verbs: Record<string, string> = { POST: "update", DELETE: "delete" };

type Data = Record<string, any>;
type AdminRequest = MedusaRequest & { auth_context?: { actor_id?: string } };

/** What an address changes, and how. Work inside one shop is about its goods and parcels. */
function read(method: string, url: string) {
  const [, , kind, id, ...rest] = url.split("?")[0].split("/");
  const [part, thing] = rest;
  const own = ["goods", "parcels", "boxes"].includes(part ?? "") && kind === "shops";
  // The last part would be the customer's id.
  if (kind === "shops" && part === "messages") return { kind, id, verb: part };
  if (own && !["order", "delivery", "rules"].includes(thing ?? ""))
    return {
      kind: part,
      id: thing,
      verb: rest[2] ?? (thing ? verbs[method] : "create"),
    };
  return {
    kind,
    id,
    verb: rest[rest.length - 1] ?? (id ? verbs[method] : "create"),
  };
}

/** Writes down everything an admin changes, whichever route it goes through. */
export async function logAdminAction(
  req: AdminRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const path = req.originalUrl.replace("/admin/", "");
  if (req.method === "GET" || quiet.test(path))
    return next();
  const { kind, id, verb } = read(req.method, req.originalUrl);
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const body = (req.body ?? {}) as Data;

  // Asked before the change, because a deleted thing has no name anymore.
  let subject = String(body.name ?? body.title ?? body.email ?? "");
  let currency: string | undefined;
  const known = subjects[kind];
  if (id && known) {
    const { data } = await query.graph({
      entity: known.entity,
      fields: [
        known.name,
        ...(known.entity === "order" ? ["currency_code"] : []),
      ],
      filters: { id },
    } as Parameters<typeof query.graph>[0]);
    const row = data[0] as Data | undefined;
    const name = known.name
      .split(".")
      .reduce<any>((value, key) => value?.[key], row);
    currency = row?.currency_code;
    subject = `${known.before ?? ""}${name ?? ""}`;
  }

  const write = async () => {
    const admin = req.auth_context?.actor_id;
    if (!admin || res.statusCode >= 300) return;
    const { data: users } = await query.graph({
      entity: "user",
      fields: ["email"],
      filters: { id: admin },
    });
    await officeOf(req.scope).createAdminActions({
      admin: users[0]?.email ?? admin,
      action: `${kind}.${verb}`,
      subject_id: id ?? null,
      subject,
      detail: describe(body, currency),
    });
  };

  // Written before the answer leaves, so the page that asks for the log next already finds it.
  const end = res.end.bind(res) as (...args: unknown[]) => void;
  res.end = ((...args: unknown[]) => {
    write()
      .catch((error) =>
        req.scope
          .resolve(ContainerRegistrationKeys.LOGGER)
          .error(`The admin log missed ${kind}.${verb}: ${error.message}`),
      )
      .finally(() => end(...args));
    return res;
  }) as typeof res.end;
  next();
}

/** The reason or the new amount. For anything else only which fields changed, never their content. */
function describe(body: Data, currency?: string) {
  if (Array.isArray(body.answers)) return "";
  if (typeof body.reason === "string") {
    const reason = body.reason.trim().slice(0, 500);
    return typeof body.amount === "number"
      ? `${money(body.amount, currency)}. ${reason}`
      : reason;
  }
  if (typeof body.stage === "string") return body.stage;
  const methods = body.methods ?? body.off;
  if (Array.isArray(methods)) return methods.join(", ") || "none";
  if (Object.keys(body).length === 1 && typeof (body.price ?? body.amount) === "number")
    return money(body.price ?? body.amount);
  if (typeof body.got === "boolean") return body.got ? "paid" : "not taken";
  if (typeof body.value === "number") return `${body.value}%`;
  return Object.keys(body)
    .flatMap((key) => (key === "metadata" ? Object.keys(body.metadata ?? {}) : key))
    .join(", ");
}
