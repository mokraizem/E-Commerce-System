import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { moveOrder } from "../../../../../lib/orders-office";
import { STAGES } from "../../../../../lib/parcels";
import { parse } from "../../../../../lib/vendor-request";

const input = z.object({ stage: z.enum([...STAGES, "delivered"]) }).strict();

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const { stage } = parse(input, req.body);
  await moveOrder(req.scope, req.auth_context.actor_id, req.params.id!, stage);
  res.sendStatus(204);
}
