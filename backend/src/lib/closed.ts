import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";

/**
 * A vendor closes their shop for a while with `closed: true` in its metadata.
 * Mercur has closing dates too, but they hide the shop, and customers may still look at this one.
 * Refuses when one of these shops is closed.
 */
export async function checkOpen(container: MedusaContainer, sellers: string[]) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller",
    fields: ["name", "metadata"],
    filters: { id: sellers },
  });
  const closed = data
    .filter((seller) => seller.metadata?.closed === true)
    .map((seller) => seller.name);
  if (closed.length)
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `${closed.join(" and ")} ${closed.length === 1 ? "is" : "are"} closed for now.`,
    );
}
