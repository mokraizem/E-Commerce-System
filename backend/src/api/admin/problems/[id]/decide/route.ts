import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { readReason } from "../../../../../lib/holds";
import { decideReturn } from "../../../../../lib/returns";
import { parse } from "../../../../../lib/vendor-request";

const input = z.object({ side: z.enum(["customer", "shop"]) });

/** Gives the customer the money back, or agrees with the shop. Both read the reason. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { side } = parse(input, req.body);
  const reason = readReason(req.body);
  await decideReturn(req.scope, req.auth_context.actor_id, req.params.id!, side, reason);
  res.sendStatus(204);
}
