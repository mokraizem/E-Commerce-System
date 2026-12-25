import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { completeCartWithSplitOrdersWorkflow } from "@mercurjs/core/workflows";
import { checkOpen } from "../../lib/closed";
import { openMethods, providers, shopsRefusing } from "../../lib/payments";

/** Buying needs an account that is no admin's, shops that are open, and a way to pay that every shop in the order turned on. */
completeCartWithSplitOrdersWorkflow.hooks.validate(
  async ({ input }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data } = await query.graph({
      entity: "cart",
      fields: [
        "customer.has_account",
        "customer.email",
        "items.offer.seller_id",
        "payment_collection.payment_sessions.provider_id",
        "payment_collection.payment_sessions.status",
      ],
      filters: { id: input.cart_id },
    });
    const cart = data[0];
    if (!cart?.customer?.has_account) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Sign in before you buy.",
      );
    }
    // Someone who runs the market can't shop in it, also not with a customer account under the same address.
    const { data: admins } = await query.graph({
      entity: "user",
      fields: ["id"],
      filters: { email: cart.customer.email ?? "" },
    });
    if (admins.length) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Admins can't buy in their own market.",
      );
    }
    const sellers = new Set<string>();
    for (const item of cart.items ?? []) {
      const seller = (item as { offer?: { seller_id?: string } } | null)?.offer
        ?.seller_id;
      if (seller) sellers.add(seller);
    }
    await checkOpen(container, [...sellers]);
    const sessions = cart.payment_collection?.payment_sessions ?? [];
    const open = await openMethods(container);
    for (const session of sessions) {
      if (!session || session.status === "canceled") continue;
      const method = open.find((m) => providers[m] === session.provider_id);
      const refusing = method
        ? await shopsRefusing(container, method, [...sellers])
        : ["The market"];
      if (refusing.length) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          `${refusing.join(", ")} can't be paid this way.`,
        );
      }
    }
  },
);
