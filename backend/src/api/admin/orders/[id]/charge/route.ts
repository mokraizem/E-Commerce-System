import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { chargeOrder } from "../../../../../lib/orders-office";

/** Tries again to take a payment that failed after the order was made. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  await chargeOrder(req.scope, req.params.id!);
  res.sendStatus(204);
}
