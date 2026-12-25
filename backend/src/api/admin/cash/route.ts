import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { listDebts, saveCashRules } from "../../../lib/cash";
import { parse } from "../../../lib/vendor-request";

/** Which shops owe commission on cash, and the rules for it. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await listDebts(req.scope));
}

const input = z
  .object({
    limit: z.number().int().min(100).max(2000),
    where: z.string().trim().max(500),
  })
  .strict();

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  await saveCashRules(req.scope, parse(input, req.body));
  res.sendStatus(204);
}
