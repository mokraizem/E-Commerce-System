import type { MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { settleReturn } from "../../../../../lib/returns";
import { parse, type VendorRequest, who } from "../../../../../lib/vendor-request";

const input = z
  .object({ places: z.record(z.string(), z.enum(["sell", "aside"])) })
  .strict();

/** Gives the money back, with each thing back on the counter or set aside. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { shop, by } = who(req);
  const { places } = parse(input, req.body);
  await settleReturn(req.scope, shop, by, req.params.id!, places);
  res.sendStatus(204);
}
