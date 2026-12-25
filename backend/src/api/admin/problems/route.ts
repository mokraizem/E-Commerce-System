import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listProblems } from "../../../lib/returns";

/** The returns where a shop and a customer don't agree. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ problems: await listProblems(req.scope) });
}
