import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { readReason } from "../../../../../lib/holds";
import { refundOrder } from "../../../../../lib/orders-office";
import { parse } from "../../../../../lib/vendor-request";
import { ORDER_REFUNDED } from "../../../../../subscribers/order-changed";

const input = z.object({
  amount: z.number().positive().multipleOf(0.01),
  refunded: z.number().min(0),
});

/** Gives back a part of what was paid, or all of it. The customer reads the reason. */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const id = req.params.id!;
  const reason = readReason(req.body);
  const { amount, refunded } = parse(input, req.body);
  await refundOrder(req.scope, req.auth_context.actor_id, id, {
    amount,
    refunded,
    reason,
  });
  await req.scope
    .resolve(Modules.EVENT_BUS)
    .emit({ name: ORDER_REFUNDED, data: { id, amount, reason } });
  res.sendStatus(204);
}
