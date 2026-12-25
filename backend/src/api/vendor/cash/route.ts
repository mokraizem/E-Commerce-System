import type { MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { saySent, shopCash } from "../../../lib/cash";
import { parse, type VendorRequest, who } from "../../../lib/vendor-request";

/** What the shop owes the market for orders that were paid in cash. */
export async function GET(req: VendorRequest, res: MedusaResponse) {
  res.json(await shopCash(req.scope, who(req).shop));
}

/** What the person saw when they said that they sent it. */
const input = z.object({ amount: z.number().positive() }).strict();

export async function POST(req: VendorRequest, res: MedusaResponse) {
  await saySent(req.scope, who(req).shop, parse(input, req.body).amount);
  res.sendStatus(204);
}
