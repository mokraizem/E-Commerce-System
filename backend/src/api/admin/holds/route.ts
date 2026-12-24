import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { officeOf } from "../../../lib/holds";

/** Every blocked customer and hidden product, with the reason. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const holds = await officeOf(req.scope).listHolds(
    {},
    { select: ["subject_id", "kind", "reason"], take: null },
  );
  res.json({ holds });
}
