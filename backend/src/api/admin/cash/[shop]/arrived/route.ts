import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { sayArrived } from "../../../../../lib/cash";
import { parse } from "../../../../../lib/vendor-request";

/** What the admin saw. A second click finds another amount and stops. */
const input = z.object({ amount: z.number().positive() }).strict();

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  await sayArrived(req.scope, req.params.shop!, parse(input, req.body).amount);
  res.sendStatus(204);
}
