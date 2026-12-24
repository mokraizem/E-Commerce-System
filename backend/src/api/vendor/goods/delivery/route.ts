import type { MedusaResponse } from "@medusajs/framework/http";
import { deliveryInput, setDelivery } from "../../../../lib/goods";
import { parse, type VendorRequest, who } from "../../../../lib/vendor-request";

export async function POST(req: VendorRequest, res: MedusaResponse) {
  await setDelivery(req.scope, who(req).shop, parse(deliveryInput, req.body));
  res.sendStatus(204);
}
