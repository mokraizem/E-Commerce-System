import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils";
import {
  cancelOrderWorkflow,
  refundPaymentWorkflow,
} from "@medusajs/medusa/core-flows";
import { arrivalsOf } from "./aftercare";
import { arrive } from "./arrivals";
import { type CashState, cashOf, isCash, writeCashBack } from "./cash";
import { finishOf } from "./catalog";
import { takeMoney } from "./checkout";
import { moveParcel, type Stage } from "./parcels";

export const STATES = [
  "waiting",
  "packed",
  "sent",
  "delivered",
  "cancelled",
] as const;
export type State = (typeof STATES)[number];

const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

type Search = {
  q?: string;
  state?: State;
  customer_id?: string;
  limit: number;
  offset: number;
};

type Knex = {
  raw: (
    sql: string,
    values: Record<string, unknown>,
  ) => Promise<{ rows: { id: string; count: string }[] }>;
};

/** How far a parcel is. Medusa works this out per order, so it can't search by it. */
const STATE = `case
  when o.status = 'canceled' then 'cancelled'
  when f.id is null then 'waiting'
  when f.delivered_at is not null or arr.id is not null then 'delivered'
  when f.shipped_at is not null then 'sent'
  else 'packed'
end`;

/** Finds parcels by number, customer, shop or product, the newest first. */
async function findIds(scope: MedusaContainer, search: Search) {
  const { q = "", state, customer_id, limit, offset } = search;
  const { rows } = await (
    scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as Knex
  ).raw(
    `select o.id, count(*) over () as count
    from "order" o
    join order_order_seller_seller os on os.order_id = o.id and os.deleted_at is null
    join seller s on s.id = os.seller_id
    left join order_address a on a.id = o.shipping_address_id
    left join arrival arr on arr.order_id = o.id and arr.deleted_at is null
    left join lateral (
      select f.* from order_fulfillment l
      join fulfillment f on f.id = l.fulfillment_id
      where l.order_id = o.id and l.deleted_at is null and f.canceled_at is null
      limit 1
    ) f on true
    where o.deleted_at is null
      and (:customer = '' or o.customer_id = :customer)
      and (:state = '' or ${STATE} = :state)
      and (:q = '' or o.display_id::text = :q or o.email ilike :like or s.name ilike :like
        or concat_ws(' ', a.first_name, a.last_name) ilike :like
        or exists (
          select 1 from order_item i join order_line_item li on li.id = i.item_id
          where i.order_id = o.id and li.product_title ilike :like
        ))
    order by o.display_id desc
    limit :limit offset :offset`,
    {
      q,
      like: `%${q.replace(/[\\%_]/g, "\\$&")}%`,
      state: state ?? "",
      customer: customer_id ?? "",
      limit,
      offset,
    },
  );
  return { ids: rows.map((row) => row.id), count: Number(rows[0]?.count ?? 0) };
}

type Money = { amount: number; note?: string | null }[] | null;
type Payment = {
  id: string;
  canceled_at: Date | null;
  captures: Money;
  refunds: Money;
};
type Collections = { id: string; payments: Payment[] | null }[] | null;
export type Row = {
  id: string;
  /** When someone said that it is at the door, and how long things can go back from then. */
  arrival?: { at: Date; days: number };
  /** Only for an order that is paid at the door. */
  cash?: CashState;
  metadata: Record<string, unknown> | null;
  display_id: number;
  status: string;
  created_at: Date;
  email: string;
  customer_id: string | null;
  currency_code: string;
  total: number;
  shipping_total: number;
  seller: {
    id: string;
    name: string;
    handle: string;
    email: string;
    metadata: Record<string, unknown> | null;
  } | null;
  payment_collections: Collections;
  cart: { payment_collection: NonNullable<Collections>[number] | null } | null;
  fulfillments:
    | {
        id: string;
        shipped_at: Date | null;
        delivered_at: Date | null;
        canceled_at: Date | null;
      }[]
    | null;
  shipping_address: Record<string, string | null> | null;
  items: {
    id: string;
    product_title: string;
    variant_title: string | null;
    thumbnail: string | null;
    quantity: number;
    unit_price: number;
    metadata: { offer_id?: string } | null;
  }[];
};

const PAYMENTS = [
  "id",
  "payments.id",
  "payments.canceled_at",
  "payments.captures.amount",
  "payments.refunds.amount",
  "payments.refunds.note",
];

export async function loadOrders(scope: MedusaContainer, id: string[]) {
  if (!id.length) return [];
  const { data } = await scope
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "status",
        "created_at",
        "email",
        "customer_id",
        "metadata",
        "currency_code",
        "total",
        "shipping_total",
        "seller.id",
        "seller.name",
        "seller.handle",
        "seller.email",
        "seller.metadata",
        "fulfillments.id",
        "fulfillments.shipped_at",
        "fulfillments.delivered_at",
        "fulfillments.canceled_at",
        "shipping_address.*",
        "items.id",
        "items.product_title",
        "items.variant_title",
        "items.thumbnail",
        "items.quantity",
        "items.unit_price",
        "items.metadata",
        ...PAYMENTS.map((field) => `payment_collections.${field}`),
        ...PAYMENTS.map((field) => `cart.payment_collection.${field}`),
      ],
      filters: { id },
    });
  const rows = data as unknown as Row[];
  const [arrivals, cash] = await Promise.all([
    arrivalsOf(scope, id),
    cashOf(scope, rows.filter(isCash).map((row) => row.id)),
  ]);
  return rows.map((row) => ({
    ...row,
    arrival: arrivals.get(row.id),
    cash: cash.get(row.id),
  }));
}

const sum = (all: Money) =>
  (all ?? []).reduce((total, { amount }) => total + Number(amount), 0);

/** Until the money is taken, all shops of an order share one payment. Then each has its own. */
export function moneyOf({ payment_collections, cart, cash, total, arrival }: Row) {
  if (cash)
    return {
      payment: undefined,
      // Nobody hands over a parcel without the money.
      paid: cash.taken || arrival ? Number(total) : 0,
      refunded: sum(cash.back),
      refunds: cash.back,
      owed: undefined,
    };
  const payment = payment_collections
    ?.flatMap((c) => c.payments ?? [])
    .find((p) => !p.canceled_at);
  const shared = cart?.payment_collection;
  return {
    payment,
    paid: sum(payment?.captures ?? null),
    refunded: sum(payment?.refunds ?? null),
    refunds: payment?.refunds ?? [],
    /** What is still to be taken, for the whole purchase at once. */
    owed: shared?.payments?.some((p) => !p.canceled_at && !sum(p.captures))
      ? shared.id
      : undefined,
  };
}

const packingOf = ({ fulfillments }: Row) =>
  fulfillments?.find((f) => !f.canceled_at);

export function stateOf(row: Row): State {
  const packing = packingOf(row);
  if (row.status === "canceled") return "cancelled";
  if (!packing) return "waiting";
  if (packing.delivered_at || row.arrival) return "delivered";
  return packing.shipped_at ? "sent" : "packed";
}

/** Every shop's orders, as the office shows them. */
export async function listOrders(scope: MedusaContainer, search: Search) {
  const { ids, count } = await findIds(scope, search);
  const rows = await loadOrders(scope, ids);
  return {
    count,
    orders: ids.flatMap((id) => {
      const row = rows.find((r) => r.id === id);
      if (!row) return [];
      const { paid, refunded, owed } = moneyOf(row);
      const at = row.shipping_address;
      return {
        id,
        number: row.display_id,
        state: stateOf(row),
        at: row.created_at,
        shop: { id: row.seller?.id ?? "", name: row.seller?.name ?? "" },
        customer: { id: row.customer_id, email: row.email },
        currency: row.currency_code,
        total: row.total,
        delivery: row.shipping_total,
        cash: isCash(row),
        paid,
        refunded,
        owed: Boolean(owed) && row.status !== "canceled",
        address: {
          name: [at?.first_name, at?.last_name].filter(Boolean).join(" "),
          street: at?.address_1 ?? "",
          city: at?.city ?? "",
          postcode: at?.postal_code ?? "",
          country: at?.country_code ?? "",
        },
        items: [...row.items]
          .sort((a, b) => a.product_title.localeCompare(b.product_title))
          .map((item) => ({
            id: item.id,
            name: item.product_title,
            finish: finishOf(item.variant_title),
            thumbnail: item.thumbnail,
            count: item.quantity,
            price: item.unit_price,
          })),
      };
    }),
  };
}

export async function findOrder(scope: MedusaContainer, id: string) {
  const [row] = await loadOrders(scope, [id]);
  if (!row?.seller)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown order.");
  return { ...row, seller: row.seller };
}

/** One change of an order's money or state at a time, so a double click never refunds twice. */
export const alone = <T>(scope: MedusaContainer, id: string, work: () => Promise<T>) =>
  scope
    .resolve(Modules.LOCKING)
    .execute(`office-order:${id}`, work, { timeout: 30 });

/** Does what the shop would do, and what only the courier knows: that it arrived. */
export const moveOrder = (
  scope: MedusaContainer,
  by: string,
  id: string,
  to: Stage | "delivered",
) =>
  alone(scope, id, async () => {
    const row = await findOrder(scope, id);
    if (to !== "delivered") {
      await moveParcel(scope, row.seller.id, by, id, to);
      return;
    }
    const state = stateOf(row);
    if (state === "delivered") return;
    if (state !== "sent")
      throw refuse("Only a parcel that is with the courier can arrive.");
    await arrive(scope, row);
  });

const cents = (amount: number) => Math.round(amount * 100);

export const refundOrder = (
  scope: MedusaContainer,
  by: string,
  id: string,
  input: {
    amount: number;
    reason: string;
    /** What the admin saw as given back so far. A second click finds more and stops. */
    refunded: number;
    /** How much of it is for the goods. The market gives its commission on that back. */
    goods?: number;
  },
) =>
  alone(scope, id, async () => {
    const row = await findOrder(scope, id);
    const { payment, paid, refunded } = moneyOf(row);
    if (!paid || (!payment && !row.cash))
      throw refuse("Nothing was paid for this order, so nothing can go back.");
    if (cents(refunded) !== cents(input.refunded))
      throw refuse("Money already went back a moment ago. Look at it again.");
    if (cents(input.amount) > cents(paid - refunded))
      throw refuse("That is more than what is left of the payment.");
    if (row.cash) return writeCashBack(scope, row, input);
    await refundPaymentWorkflow(scope).run({
      input: {
        payment_id: payment!.id,
        amount: input.amount,
        note: input.reason,
        created_by: by,
      },
    });
  });

/** Stops an order that hasn't left yet. What was paid goes back by itself, and the goods are for sale again. */
export const cancelOrder = (scope: MedusaContainer, by: string, id: string) =>
  alone(scope, id, async () => {
    const row = await findOrder(scope, id);
    const state = stateOf(row);
    if (state === "cancelled") return;
    if (state === "sent" || state === "delivered")
      throw refuse(
        "This parcel already left. Give the money back instead.",
      );
    if (state === "packed")
      await moveParcel(scope, row.seller.id, by, id, "waiting");
    await cancelOrderWorkflow(scope).run({
      input: { order_id: id, canceled_by: by },
    });
  });

/** Takes a payment that was allowed at checkout but not taken. */
export const chargeOrder = (scope: MedusaContainer, id: string) =>
  alone(scope, id, async () => {
    const { owed } = moneyOf(await findOrder(scope, id));
    if (!owed) throw refuse("This order is already paid.");
    await takeMoney(scope, owed);
    if (moneyOf(await findOrder(scope, id)).owed)
      throw refuse("The payment company refused it. Try again later.");
  });
