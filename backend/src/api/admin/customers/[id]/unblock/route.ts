import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { officeOf } from "../../../../../lib/holds";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  await officeOf(req.scope).deleteHolds({ subject_id: req.params.id });
  res.sendStatus(204);
}
