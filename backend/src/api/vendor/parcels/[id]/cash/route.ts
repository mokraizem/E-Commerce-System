import type { MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { bringBack, takeCash } from "../../../../../lib/cash";
import { parse, type VendorRequest, who } from "../../../../../lib/vendor-request";

/** Whether the shop got the money at the door, or the parcel back. */
const input = z.object({ got: z.boolean() }).strict();

export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { got } = parse(input, req.body);
  await (got ? takeCash : bringBack)(req.scope, who(req).shop, req.params.id!);
  res.sendStatus(204);
}
