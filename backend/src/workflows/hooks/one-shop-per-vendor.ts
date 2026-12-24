import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { createSellerAccountWorkflow } from "@mercurjs/core/workflows";

/** Each vendor account can open exactly one shop. A closed shop still counts. */
createSellerAccountWorkflow.hooks.validate(async ({ input }, { container }) => {
  if (!input.member_id) return;

  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller_member",
    fields: ["id"],
    filters: { member_id: input.member_id },
  });
  if (data.length > 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This account already has a shop.",
    );
  }
});
