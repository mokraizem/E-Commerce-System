import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { getOrderGroupDetailWorkflow } from "@mercurjs/core/workflows";
import { finishOf } from "../../../../lib/catalog";

/** How far a parcel is: 0 ordered, 1 packed, 2 on its way, 3 at the door. */
const stages: Record<string, number> = {
  partially_fulfilled: 1,
  fulfilled: 1,
  partially_shipped: 2,
  shipped: 2,
  partially_delivered: 2,
  delivered: 3,
};

/** One order with a parcel from each shop, only for the customer who made it. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { id } = req.params;
  const { data: own } = await query.graph({
    entity: "order_group",
    fields: ["id"],
    filters: { id, customer_id: req.auth_context.actor_id },
  });
  if (!own.length)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown order.");

  const { result: group } = await getOrderGroupDetailWorkflow(
    req.scope,
  ).run({
    input: {
      order_group_id: id!,
      fields: [
        "orders.display_id",
        "orders.total",
        "orders.currency_code",
        "orders.shipping_total",
        "orders.seller.id",
        "orders.seller.name",
        "orders.seller.handle",
        "orders.seller.metadata",
      ],
    },
  });
  // biome-ignore lint/suspicious/noExplicitAny: the workflow doesn't describe the fields it was asked for
  const orders = ((group as any).orders as any[]).sort(
    (a, b) => a.display_id - b.display_id,
  );
  res.json({
    parcels: orders.map((order) => ({
      number: order.display_id,
      seller: order.seller,
      currency: order.currency_code,
      total: order.total,
      delivery: order.shipping_total,
      paid: order.payment_status === "captured",
      refunded: order.payment_status === "refunded",
      cancelled: order.status === "canceled",
      stage: stages[order.fulfillment_status] ?? 0,
      items: order.items.map(
        // biome-ignore lint/suspicious/noExplicitAny: as above
        (item: any) => ({
          id: item.id,
          name: item.product_title,
          finish: finishOf(item.variant_title),
          thumbnail: item.thumbnail,
          count: item.quantity,
          price: item.unit_price,
        }),
      ),
    })),
  });
}
