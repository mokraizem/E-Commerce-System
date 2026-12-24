import type { MedusaResponse } from "@medusajs/framework/http";
import { restoreGoods } from "../../../../../lib/goods";
import { type VendorRequest, who } from "../../../../../lib/vendor-request";

/** Brings back what was deleted last. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { shop, by } = who(req);
  await restoreGoods(req.scope, shop, by, req.params.id!);
  res.sendStatus(204);
}
