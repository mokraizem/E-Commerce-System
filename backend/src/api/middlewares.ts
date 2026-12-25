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
import { mailSent } from "../lib/mail";
import { isShops, lowerEmails, onlyFor, rememberRole } from "../lib/one-role";
import { uniqueShopName } from "../lib/shop-name";
import { limitTries } from "../lib/tries";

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
  req: MedusaRequest & { auth_context?: { actor_id?: string; app_metadata?: Record<string, string> } },
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const notTheirs = isShops(req);
  if (notTheirs) return next(notTheirs);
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

type AdminRequest = MedusaRequest & {
  auth_context?: { actor_id?: string };
  seller_context?: { seller_id: string };
};

/** A session lasts a day, but an admin who was removed is out at once. */
async function refuseRemovedAdmin(
  req: AdminRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const id = req.auth_context?.actor_id;
  if (!id) return next();
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "user",
    fields: ["id"],
    filters: { id },
  });
  next(
    data.length
      ? undefined
      : new MedusaError(
          MedusaError.Types.UNAUTHORIZED,
          "You are no longer an admin.",
        ),
  );
}

/** Lets an admin work in a shop through the same code as its vendor. */
async function enterShop(
  req: AdminRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const id = req.originalUrl.split("?")[0].split("/")[3];
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller",
    fields: ["id"],
    filters: { id },
  });
  if (!data[0])
    return next(new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown shop."));
  req.seller_context = { seller_id: data[0].id };
  next();
}

/** See mailSent. */
function waitForMail(
  _req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const end = res.end.bind(res) as (...args: unknown[]) => MedusaResponse;
  res.end = ((...args: unknown[]) => {
    mailSent().then(() => end(...args));
    return res;
  }) as typeof res.end;
  next();
}

export default defineMiddlewares({
  routes: [
    {
      matcher: "/*",
      methods: ["POST", "PUT", "PATCH", "DELETE"],
      middlewares: [waitForMail],
    },
    {
      matcher: /^\/auth\/[^/]+\/emailpass\/?$/,
      methods: ["POST"],
      middlewares: [lowerEmails, limitTries("signIn")],
    },
    {
      matcher: /^\/auth\/[^/]+\/emailpass\/register\/?$/,
      methods: ["POST"],
      middlewares: [lowerEmails, limitTries("register"), rememberRole],
    },
    {
      matcher: /^\/auth\/[^/]+\/emailpass\/reset-password\/?$/,
      methods: ["POST"],
      middlewares: [lowerEmails, limitTries("reset")],
    },
    {
      matcher: /^\/store\/customers\/?$/,
      methods: ["POST"],
      middlewares: [
        authenticate("customer", ["bearer"], { allowUnregistered: true }),
        lowerEmails,
        onlyFor("customer"),
      ],
    },
    {
      matcher: /^\/vendor\/sellers\/?$/,
      methods: ["POST"],
      middlewares: [
        authenticate("member", ["bearer"], { allowUnregistered: true }),
        lowerEmails,
        onlyFor("member"),
        uniqueShopName,
      ],
    },
    {
      matcher: /^\/(vendor|admin)\/sellers\/[^/]+\/?$/,
      methods: ["POST"],
      middlewares: [lowerEmails, uniqueShopName],
    },
    {
      matcher: "/admin/*",
      middlewares: [
        authenticate("user", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
        refuseRemovedAdmin,
        logAdminAction,
      ],
    },
    { matcher: "/admin/shops/*", middlewares: [enterShop] },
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
    // Files come as they are, so nothing may try to read them as a form.
    { matcher: "/vendor/models", methods: ["POST"], bodyParser: false },
    { matcher: "/admin/shops/:shop/models", methods: ["POST"], bodyParser: false },
    { matcher: "/vendor/*", middlewares: [requireApprovedShop] },
    {
      matcher: "/storefront/checkout",
      middlewares: [authenticate("customer", "bearer"), refuseBlockedCustomer],
    },
    {
      matcher: "/storefront/orders*",
      middlewares: [authenticate("customer", "bearer"), refuseBlockedCustomer],
    },
    { matcher: "/storefront/returns/photos", methods: ["POST"], bodyParser: false },
    ...["parcels", "returns", "messages", "live-messages"].map((part) => ({
      matcher: `/storefront/${part}*`,
      middlewares: [authenticate("customer", "bearer"), refuseBlockedCustomer],
    })),
  ],
});
