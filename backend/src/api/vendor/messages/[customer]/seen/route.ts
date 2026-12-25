import type { MedusaResponse } from "@medusajs/framework/http";
import { sawTalk } from "../../../../../lib/messages";
import { type VendorRequest, who } from "../../../../../lib/vendor-request";

/** Only for the shop itself. When an admin looks, the messages stay new. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  await sawTalk(req.scope, "shop", who(req).shop, req.params.customer!);
  res.sendStatus(204);
}
