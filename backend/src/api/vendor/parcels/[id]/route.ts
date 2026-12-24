import type { MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { moveParcel, STAGES } from "../../../../lib/parcels";
import { parse, type VendorRequest, who } from "../../../../lib/vendor-request";

const input = z.object({ stage: z.enum(STAGES) }).strict();

export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { shop, by } = who(req);
  const { stage } = parse(input, req.body);
  await moveParcel(req.scope, shop, by, req.params.id!, stage);
  res.sendStatus(204);
}
