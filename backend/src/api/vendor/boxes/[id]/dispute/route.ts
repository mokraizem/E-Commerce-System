import type { MedusaResponse } from "@medusajs/framework/http";
import { readReason } from "../../../../../lib/holds";
import { disputeReturn } from "../../../../../lib/returns";
import { type VendorRequest, who } from "../../../../../lib/vendor-request";

/** Something isn't right, so the market decides. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  await disputeReturn(req.scope, who(req).shop, req.params.id!, readReason(req.body));
  res.sendStatus(204);
}
