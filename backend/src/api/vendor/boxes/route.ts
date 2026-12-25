import type { MedusaResponse } from "@medusajs/framework/http";
import { shopReturns } from "../../../lib/returns";
import { type VendorRequest, who } from "../../../lib/vendor-request";

export async function GET(req: VendorRequest, res: MedusaResponse) {
  res.json(await shopReturns(req.scope, who(req).shop));
}
