import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { readReason } from "../../../../../lib/holds";
import { questionShop } from "../../../../../lib/returns";

/** Asks the shop for its side before deciding. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  await questionShop(req.scope, req.params.id!, readReason(req.body));
  res.sendStatus(204);
}
