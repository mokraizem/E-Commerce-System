import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { message, openTalk, sellerBy, writeNote } from "../../../../lib/messages";
import { parse } from "../../../../lib/vendor-request";

/** What this customer and a shop wrote to each other. The shop goes by the name in its address. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const shop = await sellerBy(req.scope, req.params.shop!);
  res.json({ talk: await openTalk(req.scope, "customer", shop, req.auth_context.actor_id) });
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = parse(message, req.body);
  const shop = await sellerBy(req.scope, req.params.shop!);
  await writeNote(req.scope, "customer", shop, req.auth_context.actor_id, input);
  res.sendStatus(204);
}
