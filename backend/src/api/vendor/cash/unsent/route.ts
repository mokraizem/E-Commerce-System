import type { MedusaResponse } from "@medusajs/framework/http";
import { takeBackSent } from "../../../../lib/cash";
import { type VendorRequest, who } from "../../../../lib/vendor-request";

/** The shop pressed too early. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  await takeBackSent(req.scope, who(req).shop);
  res.sendStatus(204);
}
