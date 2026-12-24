import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { officeOf } from "./holds";

/** What the first part of an admin address is about, and what the admin calls it. */
const subjects: Record<string, { entity: string; name: string }> = {
  sellers: { entity: "seller", name: "name" },
  applications: { entity: "seller", name: "name" },
  products: { entity: "product", name: "title" },
  offers: { entity: "offer", name: "product.title" },
  customers: { entity: "customer", name: "email" },
  "product-categories": { entity: "product_category", name: "name" },
  "commission-rates": { entity: "commission_rate", name: "name" },
};

const verbs: Record<string, string> = { POST: "update", DELETE: "delete" };

type Data = Record<string, any>;
type AdminRequest = MedusaRequest & { auth_context?: { actor_id?: string } };

/** Writes down everything an admin changes, whichever route it goes through. */
export async function logAdminAction(
  req: AdminRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  if (req.method === "GET") return next();
  const [, , kind, id, ...rest] = req.originalUrl.split("?")[0].split("/");
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const body = (req.body ?? {}) as Data;
  const verb = rest[rest.length - 1] ?? (id ? verbs[req.method] : "create");

  // Asked before the change, because a deleted thing has no name anymore.
  let subject = String(body.name ?? body.title ?? "");
  const known = subjects[kind];
  if (id && known) {
    const { data } = await query.graph({
      entity: known.entity,
      fields: [known.name],
      filters: { id },
    } as Parameters<typeof query.graph>[0]);
    const row = data[0] as Data | undefined;
    subject = known.name
      .split(".")
      .reduce<any>((value, key) => value?.[key], row) ?? "";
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
      detail: describe(body),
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
function describe(body: Data) {
  if (typeof body.reason === "string") return body.reason.trim().slice(0, 500);
  if (typeof body.price === "number") return `$${body.price}`;
  if (typeof body.value === "number") return `${body.value}%`;
  return Object.keys(body).join(", ");
}
