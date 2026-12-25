import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { readReason } from "../../../../../lib/holds";
import { askMarket } from "../../../../../lib/returns";

/** Asks the market to decide, when the shop doesn't. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await askMarket(
    req.scope,
    req.auth_context.actor_id,
    req.params.id!,
    readReason(req.body),
  );
  res.sendStatus(204);
}
