import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { completeCartWithSplitOrdersWorkflow } from "@mercurjs/core/workflows";
import { checkCash } from "../../lib/cash";
import { checkOpen } from "../../lib/closed";
import { openMethods, providers, shopsRefusing } from "../../lib/payments";

/** Buying needs a customer's account, not an admin's or a vendor's, shops that are open, and a way to pay that every shop in the order turned on. */
completeCartWithSplitOrdersWorkflow.hooks.validate(
  async ({ input }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data } = await query.graph({
      entity: "cart",
      fields: [
        "metadata",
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
    const { data: vendors } = await query.graph({
      entity: "member",
      fields: ["id"],
      filters: { email: cart.customer.email ?? "" },
    });
    if (vendors.length) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Vendors can't buy. They have a shop, not a bag.",
      );
    }
    const sellers = new Set<string>();
    for (const item of cart.items ?? []) {
      const seller = (item as { offer?: { seller_id?: string } } | null)?.offer
        ?.seller_id;
      if (seller) sellers.add(seller);
    }
    await checkOpen(container, [...sellers]);
    if (cart.metadata?.method === "cash") await checkCash(container, [...sellers]);
    const sessions = cart.payment_collection?.payment_sessions ?? [];
    // Cash and test cards share a provider, so the checkout writes down which one it is.
    const method = (await openMethods(container)).find(
      (m) => m === cart.metadata?.method,
    );
    for (const session of sessions) {
      if (!session || session.status === "canceled") continue;
      const refusing =
        method && providers[method] === session.provider_id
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
