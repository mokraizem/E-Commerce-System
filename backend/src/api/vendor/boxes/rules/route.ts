import type { MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { saveRules } from "../../../../lib/returns";
import { parse, type VendorRequest, who } from "../../../../lib/vendor-request";

const input = z
  .object({
    days: z.number().int().min(14).max(60),
    address: z.string().trim().min(1).max(300),
  })
  .strict();

/** How long customers have, and where their boxes go. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  await saveRules(req.scope, who(req).shop, parse(input, req.body));
  res.sendStatus(204);
}
