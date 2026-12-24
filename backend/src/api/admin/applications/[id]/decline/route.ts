import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils";
import { updateSellersWorkflow } from "@mercurjs/core/workflows";
import { SHOP_DECLINED } from "../../../../../subscribers/shop-reviewed";

/**
 * Declines a waiting shop. It keeps its waiting status, so it stays locked and hidden.
 * The reason is what marks it as declined, and the vendor reads it.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<{ reason?: unknown }>,
  res: MedusaResponse,
) {
  const { id } = req.params;
  const reason =
    typeof req.body.reason === "string" ? req.body.reason.trim() : "";
  if (!reason || reason.length > 500) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Give a reason of up to 500 characters.",
    );
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller",
    fields: ["status"],
    filters: { id },
  });
  if (data[0]?.status !== "pending_approval") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Only a waiting shop can be declined.",
    );
  }

  await updateSellersWorkflow(req.scope).run({
    input: { selector: { id }, update: { status_reason: reason } },
  });
  await req.scope
    .resolve(Modules.EVENT_BUS)
    .emit({ name: SHOP_DECLINED, data: { id } });
  res.sendStatus(204);
}
