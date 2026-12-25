import type { MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { saveDesk } from "../../../lib/aftercare";
import { parse, type VendorRequest, who } from "../../../lib/vendor-request";

const input = z
  .object({ answers: z.array(z.string().trim().min(1).max(1000)).max(20) })
  .strict();

/** Keeps the answers that a shop gives often. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { answers } = parse(input, req.body);
  await saveDesk(req.scope, who(req).shop, { answers: [...new Set(answers)] });
  res.sendStatus(204);
}
