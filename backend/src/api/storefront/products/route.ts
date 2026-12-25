import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { listCatalog, listSellers } from "../../../lib/catalog";

const list = z
  .union([z.string().transform((one) => [one]), z.array(z.string()).max(100)])
  .optional();

const filter = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(100).optional(),
  shop: list,
  handle: list,
  max: z.coerce.number().min(0).optional(),
  sort: z.enum(["mix", "shop", "low", "high", "fast"]).default("shop"),
  seed: z.string().max(20).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(24),
  offset: z.coerce.number().int().min(0).default(0),
});

/** Products for the site, with the shops that sell them. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const input = filter.safeParse(req.query);
  if (!input.success) {
    res.status(400).json({ message: "Unknown filter." });
    return;
  }
  const { shop: shops, handle: handles, ...rest } = input.data;
  const found = await listCatalog(req.scope, { ...rest, shops, handles });
  const sellers = await listSellers(req.scope, found.products);
  res.json({ ...found, sellers });
}
