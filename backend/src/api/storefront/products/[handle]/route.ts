import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  ProductStatus,
} from "@medusajs/framework/utils";
import { listOffers, listSellers } from "../../../../lib/catalog";

/** One product with its finishes, and every shop that sells it. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "title",
      "subtitle",
      "description",
      "metadata",
      "images.url",
      "variants.id",
      "variants.title",
      "variants.thumbnail",
      "variants.variant_rank",
      "variants.metadata",
    ],
    filters: { handle: req.params.handle, status: ProductStatus.PUBLISHED },
  });
  const product = data[0];
  const offers = product ? await listOffers(req.scope, product.id) : [];
  if (!offers.length) {
    res.status(404).json({ message: "Nobody sells this now." });
    return;
  }
  const sellers = await listSellers(req.scope, offers);
  res.json({ product, offers, sellers });
}
