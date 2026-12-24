import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { findOffers, listSellers } from "../../../lib/catalog";

const ids = z.object({ offers: z.array(z.string().max(100)).max(100) });

/** The things in a bag as they are now. What is no longer on sale is missing from the answer. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const input = ids.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ message: "Unknown bag." });
    return;
  }
  const products = input.data.offers.length
    ? await findOffers(req.scope, input.data.offers)
    : [];
  const sellers = await listSellers(req.scope, products);
  res.json({ products, sellers, count: products.length });
}
