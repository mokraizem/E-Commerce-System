import type { MedusaResponse } from "@medusajs/framework/http";
import { listParcels } from "../../../lib/parcels";
import { type VendorRequest, who } from "../../../lib/vendor-request";

export async function GET(req: VendorRequest, res: MedusaResponse) {
  res.json({ parcels: await listParcels(req.scope, who(req).shop) });
}
