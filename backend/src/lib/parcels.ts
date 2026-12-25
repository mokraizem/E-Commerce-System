import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils";
import {
  cancelOrderFulfillmentWorkflow,
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
} from "@mercurjs/core/workflows";
import { arrivalsOf } from "./aftercare";
import { cashOf, isCash } from "./cash";
import { finishOf } from "./catalog";

/** How far a shop is with a parcel. */
export const STAGES = ["waiting", "packed", "sent"] as const;
export type Stage = (typeof STAGES)[number];

/** A parcel on its way stays in the vendor's list this long. */
const DAYS_SHOWN = 30;
const DAY = 24 * 60 * 60 * 1000;

const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

type Packing = {
  id: string;
  shipped_at: Date | null;
  delivered_at: Date | null;
  canceled_at: Date | null;
};
type OrderState = {
  id: string;
  status: string;
  metadata: Record<string, unknown> | null;
  fulfillments: (Packing | null)[] | null;
  items: ({ id: string; quantity: number } | null)[] | null;
};
const STATE = [
  "id",
  "status",
  "metadata",
  "fulfillments.id",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
];

/** A shop packs a whole order at once, so there is one packing at most that wasn't undone. */
const packingOf = ({ fulfillments }: OrderState) =>
  fulfillments?.find((f) => f && !f.canceled_at) ?? undefined;

const stageOf = (packing?: Packing): Stage =>
  packing ? (packing.shipped_at ? "sent" : "packed") : "waiting";

async function findOrders<T extends OrderState>(
  scope: MedusaContainer,
  id: string[],
  fields: string[],
) {
  if (!id.length) return [];
  const { data } = await scope
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "order", fields: [...STATE, ...fields], filters: { id } });
  return data as unknown as T[];
}

export async function ordersOf(scope: MedusaContainer, seller_id: string, id?: string) {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order_seller",
    fields: ["order_id"],
    filters: { seller_id, ...(id && { order_id: id }) },
  });
  return data.map(({ order_id }) => order_id as string);
}

type OrderRow = Omit<OrderState, "items"> & {
  display_id: number;
  currency_code: string;
  total: number;
  created_at: Date;
  shipping_address: {
    first_name: string | null;
    last_name: string | null;
    address_1: string | null;
    postal_code: string | null;
    city: string | null;
    country_code: string | null;
  } | null;
  items: {
    id: string;
    product_title: string;
    variant_title: string | null;
    thumbnail: string | null;
    quantity: number;
  }[];
};

/** What a shop has to pack and send, the oldest first, and what left lately. */
export async function listParcels(scope: MedusaContainer, shop: string) {
  const recently = Date.now() - DAYS_SHOWN * DAY;
  const [ids, { data: sellers }] = await Promise.all([
    ordersOf(scope, shop),
    scope.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "seller",
      fields: ["metadata"],
      filters: { id: shop },
    }),
  ]);
  const { packs, arrives } = sellers[0]?.metadata ?? {};
  const [all, arrivals] = await Promise.all([
    findOrders(scope, ids, []),
    arrivalsOf(scope, ids),
  ]);
  const cash = await cashOf(scope, all.filter(isCash).map((order) => order.id));
  const open = all.filter((order) => {
    const packing = packingOf(order);
    if (order.status === "canceled") return false;
    // It stays until the shop says what became of the money.
    if (cash.has(order.id)) return !cash.get(order.id)!.taken;
    if (packing?.delivered_at || arrivals.has(order.id)) return false;
    return (
      !packing?.shipped_at || new Date(packing.shipped_at).getTime() > recently
    );
  });
  const orders = await findOrders<OrderRow>(
    scope,
    open.map((order) => order.id),
    [
      "display_id",
      "currency_code",
      "total",
      "created_at",
      "shipping_address.*",
      "items.id",
      "items.product_title",
      "items.variant_title",
      "items.thumbnail",
      "items.quantity",
    ],
  );
  return orders
    .sort((a, b) => a.display_id - b.display_id)
    .map((order) => {
      const at = order.shipping_address;
      const after = (days: unknown) =>
        new Date(new Date(order.created_at).getTime() + Number(days ?? 0) * DAY);
      return {
        id: order.id,
        number: order.display_id,
        stage: stageOf(packingOf(order)),
        /** What the shop promised its customers. */
        send_by: after(packs),
        arrives_by: after(arrives),
        currency: order.currency_code,
        total: order.total,
        /** The customer pays at the door. */
        cash: isCash(order),
        /** The customer says that it is there. */
        here: arrivals.has(order.id),
        address: {
          name: [at?.first_name, at?.last_name].filter(Boolean).join(" "),
          street: at?.address_1 ?? "",
          city: [at?.postal_code, at?.city].filter(Boolean).join(" "),
          country: at?.country_code ?? "",
        },
        // The database gives them in any order, and the list must not change by itself.
        items: [...order.items]
          .sort((a, b) => a.product_title.localeCompare(b.product_title))
          .map((item) => ({
            id: item.id,
            name: item.product_title,
            finish: finishOf(item.variant_title),
            thumbnail: item.thumbnail,
            count: item.quantity,
          })),
      };
    });
}

/** Moves a parcel along, or back to be packed again as long as it is in the shop. */
export async function moveParcel(
  scope: MedusaContainer,
  shop: string,
  by: string,
  id: string,
  to: Stage,
) {
  // A double click, or the same shop open in two windows, must not pack something twice.
  await scope
    .resolve(Modules.LOCKING)
    .execute(`parcel:${id}`, () => move(scope, shop, by, id, to), {
      timeout: 30,
    });
}

async function move(
  scope: MedusaContainer,
  shop: string,
  by: string,
  id: string,
  to: Stage,
) {
  const [order] = await findOrders(scope, await ordersOf(scope, shop, id), [
    "items.id",
    "items.quantity",
  ]);
  if (!order)
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Your shop has no such order.",
    );
  if (order.status === "canceled")
    throw refuse("This order was cancelled. Don't send it.");
  let packing = packingOf(order);
  const from = stageOf(packing);
  if (from === to) return;
  if (from === "sent") throw refuse("This parcel is already with the courier.");

  if (to === "waiting") {
    await cancelOrderFulfillmentWorkflow(scope).run({
      input: { order_id: id, fulfillment_id: packing!.id, canceled_by: by },
    });
    return;
  }
  const items = (order.items ?? []).flatMap((item) =>
    item ? [{ id: item.id, quantity: item.quantity }] : [],
  );
  if (!packing) {
    const { result } = await createOrderFulfillmentWorkflow(scope).run({
      input: { order_id: id, created_by: by, items, requires_shipping: true },
    });
    packing = result as unknown as Packing;
  }
  if (to === "sent") {
    await createOrderShipmentWorkflow(scope).run({
      input: {
        order_id: id,
        fulfillment_id: packing.id,
        created_by: by,
        items,
        labels: [],
      },
    });
  }
}
