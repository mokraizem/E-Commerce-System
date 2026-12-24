import type { MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { orderGoods } from "../../../../lib/goods";
import { parse, type VendorRequest, who } from "../../../../lib/vendor-request";

const input = z.object({ ids: z.array(z.string()).max(1000) });

export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { shop, by } = who(req);
  await orderGoods(req.scope, shop, by, parse(input, req.body).ids);
  res.sendStatus(204);
}
