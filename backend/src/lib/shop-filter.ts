import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

/** Mercur accepts seller_id for an admin's product list, but products don't have that field. The shop's offers do. */
export async function filterByShop(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const { seller_id, id } = req.filterableFields;
  if (!seller_id) return next();
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "offer",
    fields: ["product_id"],
    filters: { seller_id: seller_id as string },
  });
  const ids = new Set(data.map((offer) => offer.product_id));
  delete req.filterableFields.seller_id;
  req.filterableFields.id = id
    ? [id].flat().filter((one) => ids.has(one as string))
    : [...ids];
  next();
}
