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

export default defineMiddlewares({
  routes: [
    { matcher: "/vendor/*", middlewares: [requireApprovedShop] },
    {
      matcher: "/storefront/questions",
      middlewares: [authenticate("customer", "bearer")],
    },
  ],
});
