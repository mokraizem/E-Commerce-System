import {
  authenticate,
  defineMiddlewares,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { logAdminAction } from "../lib/action-log";
import { findHold } from "../lib/holds";
import { filterByShop } from "../lib/shop-filter";

/** A shop can only be worked on once the admin has approved it. Its own application stays open. */
async function requireApprovedShop(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const id = req.header("x-seller-id") || req.session?.seller_id;
  const open = ["/vendor/sellers", "/vendor/application"];
  if (!id || open.some((path) => req.originalUrl.startsWith(path)))
    return next();

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller",
    fields: ["status"],
    filters: { id },
  });
  if (data[0]?.status === "pending_approval") {
    return next(
      new MedusaError(
        MedusaError.Types.FORBIDDEN,
        "This shop is waiting for approval.",
      ),
    );
  }
  next();
}

/** A blocked customer is shut out of everything that belongs to an account. Looking around stays possible. */
async function refuseBlockedCustomer(
  req: MedusaRequest & { auth_context?: { actor_id?: string } },
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const id = req.auth_context?.actor_id;
  const hold = id ? await findHold(req.scope, id) : undefined;
  next(
    hold &&
      new MedusaError(
        MedusaError.Types.FORBIDDEN,
        `This account is blocked. ${hold.reason}`,
      ),
  );
}

export default defineMiddlewares({
  routes: [
    { matcher: "/admin/*", middlewares: [logAdminAction] },
    {
      matcher: "/admin/products",
      methods: ["GET"],
      middlewares: [filterByShop],
    },
    {
      matcher: "/store/*",
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
        refuseBlockedCustomer,
      ],
    },
    { matcher: "/vendor/*", middlewares: [requireApprovedShop] },
    {
      matcher: "/storefront/checkout",
      middlewares: [authenticate("customer", "bearer"), refuseBlockedCustomer],
    },
    {
      matcher: "/storefront/orders/*",
      middlewares: [authenticate("customer", "bearer"), refuseBlockedCustomer],
    },
    {
      matcher: "/storefront/questions",
      middlewares: [authenticate("customer", "bearer"), refuseBlockedCustomer],
    },
  ],
});
