import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { readReason } from "../../../../../lib/holds";
import { cancelOrder } from "../../../../../lib/orders-office";
import { ORDER_CALLED_OFF } from "../../../../../subscribers/order-changed";

/** Cancels an order that is still in the shop. The customer and the shop read the reason. */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const id = req.params.id!;
  const reason = readReason(req.body);
  await cancelOrder(req.scope, req.auth_context.actor_id, id);
  await req.scope
    .resolve(Modules.EVENT_BUS)
    .emit({ name: ORDER_CALLED_OFF, data: { id, reason } });
  res.sendStatus(204);
}
