import type { MedusaResponse } from "@medusajs/framework/http";
import { deskOf } from "../../../lib/aftercare";
import { shopTalks } from "../../../lib/messages";
import { type VendorRequest, who } from "../../../lib/vendor-request";

export async function GET(req: VendorRequest, res: MedusaResponse) {
  const { shop } = who(req);
  const [talks, { answers }] = await Promise.all([
    shopTalks(req.scope, shop),
    deskOf(req.scope, shop),
  ]);
  res.json({ talks, answers });
}
