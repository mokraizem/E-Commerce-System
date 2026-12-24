import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { createSellerAccountWorkflow } from "@mercurjs/core/workflows";

/**
 * Each vendor account can open exactly one shop. A closed shop still counts.
 * The shop must use the account's own email. The database allows an email only once,
 * so two requests at the same moment can't open two shops either.
 */
createSellerAccountWorkflow.hooks.validate(async ({ input }, { container }) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: identities } = await query.graph({
    entity: "provider_identity",
    fields: ["entity_id"],
    filters: { auth_identity_id: input.auth_identity_id },
  });
  const emails = [input.seller.email, input.member_email ?? input.seller.email];
  const own = identities.map((identity) => identity.entity_id);
  if (!emails.every((email) => own.includes(email))) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "A shop must use its owner's email.",
    );
  }

  if (!input.member_id) return;
  const { data: shops } = await query.graph({
    entity: "seller_member",
    fields: ["id"],
    filters: { member_id: input.member_id },
  });
  if (shops.length > 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This account already has a shop.",
    );
  }
});
