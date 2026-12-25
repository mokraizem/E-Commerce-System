import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { listOrders, STATES } from "../../../lib/orders-office";
import { parse } from "../../../lib/vendor-request";

const search = z.object({
  q: z.string().trim().max(100).optional(),
  state: z.enum(STATES).optional(),
  customer_id: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

/** What every shop sold. An order at two shops is two parcels, each with its own number. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await listOrders(req.scope, parse(search, req.query)));
}
