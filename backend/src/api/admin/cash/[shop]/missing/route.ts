import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { sayMissing } from "../../../../../lib/cash";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  await sayMissing(req.scope, req.params.shop!);
  res.sendStatus(204);
}
