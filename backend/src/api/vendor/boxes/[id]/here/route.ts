import type { MedusaResponse } from "@medusajs/framework/http";
import { receiveReturn } from "../../../../../lib/returns";
import { type VendorRequest, who } from "../../../../../lib/vendor-request";

export async function POST(req: VendorRequest, res: MedusaResponse) {
  await receiveReturn(req.scope, who(req).shop, req.params.id!);
  res.sendStatus(204);
}
