import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { backUntil } from "./arrivals";
import { finishOf } from "./catalog";
import { loadOrders, moneyOf, stateOf } from "./orders-office";
import { leftOf, returnsOf } from "./returns";

const MOST = 50;

type Group = { id: string; created_at: Date; orders: { id: string }[] };

/** The newest orders of a customer, with every shop's parcel in them. */
export async function listOwnOrders(scope: MedusaContainer, customer_id: string) {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order_group",
    fields: ["id", "created_at", "orders.id"],
    filters: { customer_id },
    pagination: { take: MOST, skip: 0, order: { created_at: "DESC" } },
  });
  const groups = data as unknown as Group[];
  const ids = groups.flatMap((g) => g.orders.map((o) => o.id));
  const [orders, returns] = await Promise.all([
    loadOrders(scope, ids),
    returnsOf(scope, ids),
  ]);
  return groups.map(({ id, created_at, orders: parts }) => ({
    id,
    placed: created_at,
    parcels: orders
      .filter((order) => parts.some((p) => p.id === order.id))
      .sort((a, b) => a.display_id - b.display_id)
      .map((order) => {
        const boxes = returns.filter((r) => r.order_id === order.id);
        const { id: shop, name, handle, metadata } = order.seller!;
        const left = [...leftOf(order, boxes).values()].some((count) => count > 0);
        return {
          number: order.display_id,
          state: stateOf(order),
          seller: { id: shop, name, handle, metadata },
          currency: order.currency_code,
          total: order.total,
          refunded: moneyOf(order).refunded,
          arrived: order.arrival?.at ?? null,
          /** Until then something of it can go back. */
          back_until: left ? (backUntil(order) ?? null) : null,
          returns: boxes.map(({ id, number, state }) => ({ id, number, state })),
          items: order.items.map((item) => ({
            id: item.id,
            offer: item.metadata?.offer_id ?? null,
            name: item.product_title,
            finish: finishOf(item.variant_title),
            thumbnail: item.thumbnail,
            count: item.quantity,
          })),
        };
      }),
  }));
}
