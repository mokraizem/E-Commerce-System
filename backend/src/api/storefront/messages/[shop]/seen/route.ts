import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { sawTalk, sellerBy } from "../../../../../lib/messages";

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const shop = await sellerBy(req.scope, req.params.shop!);
  await sawTalk(req.scope, "customer", shop, req.auth_context.actor_id);
  res.sendStatus(204);
}
