import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

const MOST = 50;

/** The newest orders of the customer who asks, each with what is in it. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "order_group",
    fields: [
      "id",
      "created_at",
      "orders.total",
      "orders.currency_code",
      "orders.seller.name",
      "orders.items.id",
      "orders.items.product_title",
      "orders.items.thumbnail",
    ],
    filters: { customer_id: req.auth_context.actor_id },
    pagination: { take: MOST, skip: 0, order: { created_at: "DESC" } },
  });
  res.json({
    // biome-ignore lint/suspicious/noExplicitAny: the query doesn't describe the linked orders
    orders: (data as any[]).map(({ id, created_at, orders }) => ({
      id,
      placed: created_at,
      currency: orders[0]?.currency_code,
      // biome-ignore lint/suspicious/noExplicitAny: as above
      total: orders.reduce((sum: number, o: any) => sum + Number(o.total), 0),
      // biome-ignore lint/suspicious/noExplicitAny: as above
      shops: orders.map((o: any) => o.seller.name),
      // biome-ignore lint/suspicious/noExplicitAny: as above
      items: orders.flatMap((o: any) =>
        // biome-ignore lint/suspicious/noExplicitAny: as above
        o.items.map((i: any) => ({
          id: i.id,
          name: i.product_title,
          thumbnail: i.thumbnail,
        })),
      ),
    })),
  });
}
