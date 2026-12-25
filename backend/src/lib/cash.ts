import type { InferTypeOf, MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  OrderWorkflowEvents,
} from "@medusajs/framework/utils";
import { CASH } from "../modules/cash";
import type { CashEntry } from "../modules/cash/models/cash-entry";
import type CashService from "../modules/cash/service";
import { shortName, tell } from "./aftercare";
import { arrive } from "./arrivals";
import { siteUrl, stallPicture } from "./mail";
import { money } from "./money";
import { alone, findOrder, type Row, stateOf } from "./orders-office";
import { marketStore, saveInStore } from "./payments";
import { restock } from "./returns";

type Entry = InferTypeOf<typeof CashEntry>;

/** What a shop may owe before customers can't pay it in cash anymore, until an admin sets it. */
const USUAL_LIMIT = 500;
const DAY = 24 * 60 * 60 * 1000;
/** A courier has brought the money by then. */
const LATE_DAYS = 14;
/** How long the office still shows a shop that owes nothing anymore. */
const DAYS_SHOWN = 7;

const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message);
const cents = (amount: unknown) => Math.round(Number(amount) * 100);
const sumOf = (entries: { amount: unknown }[]) =>
  entries.reduce((sum, { amount }) => sum + cents(amount), 0) / 100;

const cashService = (scope: MedusaContainer): CashService => scope.resolve(CASH);

/** Written on the order when it is placed, so it can never be lost between two tables. */
export const isCash = (order: { metadata?: Record<string, unknown> | null }) =>
  order.metadata?.method === "cash";

export type CashState = {
  /** The shop has the money. */
  taken: boolean;
  back: { amount: number; note: string; commission: number }[];
};

/** What happened to the cash of these orders so far. */
export async function cashOf(scope: MedusaContainer, order_id: string[]) {
  const found = new Map<string, CashState>(
    order_id.map((id) => [id, { taken: false, back: [] }]),
  );
  if (!order_id.length) return found;
  const entries = await cashService(scope).listCashEntries(
    { order_id },
    { take: 10_000 },
  );
  for (const { order_id, kind, cash, amount, note } of entries) {
    const state = found.get(order_id)!;
    if (kind === "sale") state.taken = true;
    else
      state.back.push({
        amount: Number(cash),
        note,
        commission: -Number(amount),
      });
  }
  return found;
}

const goodsOf = (row: Row) =>
  (cents(row.total) - cents(row.shipping_total)) / 100;

/** The commission of an order, as it was when the customer bought it. */
async function commissionOf(scope: MedusaContainer, row: Row) {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "commission_line",
    fields: ["amount"],
    filters: { item_id: row.items.map((item) => item.id) },
  });
  return sumOf(data as { amount: unknown }[]);
}

const about = (row: Row) => ({
  seller_id: row.seller!.id,
  order_id: row.id,
  number: row.display_id,
  who: shortName(
    row.shipping_address?.first_name,
    row.shipping_address?.last_name,
  ),
});

async function findCashOrder(scope: MedusaContainer, shop: string, id: string) {
  const row = await findOrder(scope, id);
  if (row.seller.id !== shop)
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Your shop has no such order.",
    );
  if (!isCash(row)) throw refuse("This order wasn't paid in cash.");
  const state = stateOf(row);
  if (state === "waiting" || state === "packed")
    throw refuse("Hand it to the courier first.");
  return { row, state };
}

/** The courier brought the money, so the shop owes the market its commission. */
export const takeCash = (scope: MedusaContainer, shop: string, id: string) =>
  alone(scope, id, async () => {
    const { row, state } = await findCashOrder(scope, shop, id);
    if (state === "cancelled") throw refuse("This order was cancelled.");
    if (row.cash?.taken) return;
    await cashService(scope).createCashEntries({
      ...about(row),
      kind: "sale",
      cash: row.total,
      goods: goodsOf(row),
      amount: await commissionOf(scope, row),
    });
    // Nobody pays at the door for a parcel that isn't there.
    if (!row.arrival) await arrive(scope, row);
  });

/** Nobody took the parcel at the door. The order is over, and its things are for sale again. */
export const bringBack = (scope: MedusaContainer, shop: string, id: string) =>
  alone(scope, id, async () => {
    const { row, state } = await findCashOrder(scope, shop, id);
    if (state === "cancelled") return;
    if (row.cash?.taken) throw refuse("You already have the money for it.");
    if (state === "delivered")
      throw refuse(
        "This parcel is at the customer's door. If something is wrong, write to them.",
      );
    // Medusa's own way to cancel refuses a parcel that has left, and has no money to give back here.
    await scope.resolve(Modules.ORDER).cancel(id);
    await scope
      .resolve(Modules.EVENT_BUS)
      .emit({ name: OrderWorkflowEvents.CANCELED, data: { id } });
    for (const { metadata, quantity } of row.items)
      if (metadata?.offer_id)
        await restock(scope, { offer: metadata.offer_id, count: quantity });
    tell(scope, {
      to: row.email,
      subject: `Your order from ${row.seller!.name} is cancelled`,
      text: "The courier brought the parcel back to the shop, because nobody took it at the door. You pay nothing for it.",
      button: { label: "Go to the shop", url: `${siteUrl}/shops/${row.seller!.handle}` },
      footer: `This is about order ${row.display_id}.`,
      picture: {
        file: stallPicture(row.seller!.metadata?.awning, "empty"),
        background: "#dcd8d0",
      },
    });
  });

/** The shop gives cash back itself, and doesn't owe the commission on it. */
export async function writeCashBack(
  scope: MedusaContainer,
  row: Row,
  { amount, reason, goods }: { amount: number; reason: string; goods?: number },
) {
  const all = await commissionOf(scope, row);
  const left =
    cents(all) - cents(sumOf(row.cash!.back.map((b) => ({ amount: b.commission }))));
  const sold = goodsOf(row);
  // The market takes nothing from delivery. Without a word about it, the money is for the goods.
  const part = Math.min(goods ?? amount, sold);
  const commission = Math.min(left, sold ? cents((all * part) / sold) : 0) / 100;
  await cashService(scope).createCashEntries({
    ...about(row),
    kind: "back",
    cash: amount,
    goods: part,
    amount: -commission,
    note: reason,
  });
}

/** What an admin decided about commission on cash. */
export async function cashRules(scope: MedusaContainer) {
  const { cash_limit, cash_account } = (await marketStore(scope))?.metadata ?? {};
  return {
    limit: typeof cash_limit === "number" ? cash_limit : USUAL_LIMIT,
    /** Where shops send the money. */
    where: typeof cash_account === "string" ? cash_account : "",
  };
}

export const saveCashRules = (
  scope: MedusaContainer,
  { limit, where }: { limit: number; where: string },
) => saveInStore(scope, { cash_limit: limit, cash_account: where });

type Knex = {
  raw: <T>(sql: string, values?: Record<string, unknown>) => Promise<{ rows: T[] }>;
};
const database = (scope: MedusaContainer) =>
  scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as unknown as Knex;

/** The shops that owe so much that nobody can pay them in cash now. */
export async function fullShops(scope: MedusaContainer) {
  const { limit } = await cashRules(scope);
  const { rows } = await database(scope).raw<{ seller_id: string }>(
    `select seller_id from cash_entry
    where payment_id is null and deleted_at is null
    group by seller_id having sum(amount) >= :limit`,
    { limit },
  );
  return rows.map((row) => row.seller_id);
}

/** Stops an order in cash from a shop that first has to pay its commission. */
export async function checkCash(scope: MedusaContainer, sellers: string[]) {
  const full = await fullShops(scope);
  if (sellers.some((id) => full.includes(id)))
    throw refuse("A shop in your bag can't take cash right now.");
}

const openEntries = (scope: MedusaContainer, seller_id: string) =>
  cashService(scope).listCashEntries(
    { seller_id, payment_id: null },
    { take: 10_000, order: { created_at: "DESC" } },
  );

async function waitingPayment(scope: MedusaContainer, seller_id: string) {
  const [payment] = await cashService(scope).listCashPayments({
    seller_id,
    arrived_at: null,
  });
  return payment;
}

const lineOf = (entry: Entry) => ({
  id: entry.id,
  kind: entry.kind,
  number: entry.number,
  who: entry.who,
  cash: Number(entry.cash),
  goods: Number(entry.goods),
  amount: Number(entry.amount),
  note: entry.note,
});

const monthOf = (date: Date) =>
  date.toLocaleDateString("en-CA", {
    timeZone: "Asia/Hebron",
    year: "numeric",
    month: "2-digit",
  });

/** For the shop: what it owes, for which orders, and the cash it got this month. */
export async function shopCash(scope: MedusaContainer, seller_id: string) {
  const now = new Date();
  const [open, payment, rules, recent] = await Promise.all([
    openEntries(scope, seller_id),
    waitingPayment(scope, seller_id),
    cashRules(scope),
    cashService(scope).listCashEntries(
      {
        seller_id,
        kind: "sale",
        created_at: { $gte: new Date(now.getTime() - 32 * DAY) },
      },
      { take: 10_000 },
    ),
  ]);
  const sent =
    payment &&
    (await cashService(scope).listCashEntries(
      { payment_id: payment.id },
      { take: 10_000, order: { created_at: "DESC" } },
    ));
  return {
    ...rules,
    owed: sumOf(open),
    lines: open.map(lineOf),
    /** Waits until an admin sees it in the bank. */
    sent: payment
      ? {
          amount: Number(payment.amount),
          at: payment.created_at,
          lines: sent!.map(lineOf),
        }
      : null,
    month: sumOf(
      recent
        .filter((entry) => monthOf(new Date(entry.created_at)) === monthOf(now))
        .map(({ cash }) => ({ amount: cash })),
    ),
  };
}

/** One change of what a shop owes at a time. */
const settle = <T>(scope: MedusaContainer, shop: string, work: () => Promise<T>) =>
  scope.resolve(Modules.LOCKING).execute(`cash:${shop}`, work, { timeout: 30 });

/** Puts everything that is open in one payment, if it still adds up to what the person saw. */
async function pay(
  scope: MedusaContainer,
  seller_id: string,
  amount: number,
  arrived_at: Date | null,
) {
  const open = await openEntries(scope, seller_id);
  if (cents(sumOf(open)) !== cents(amount))
    throw refuse("The amount changed a moment ago. Look at it again.");
  if (cents(amount) <= 0) throw refuse("There is nothing to pay.");
  const service = cashService(scope);
  const payment = await service.createCashPayments({ seller_id, amount, arrived_at });
  await service.updateCashEntries(
    open.map(({ id }) => ({ id, payment_id: payment.id })),
  );
}

/** The shop says that it sent what it owes. */
export const saySent = (scope: MedusaContainer, shop: string, amount: number) =>
  settle(scope, shop, async () => {
    if (await waitingPayment(scope, shop))
      throw refuse("The market still looks for the money that you sent before.");
    await pay(scope, shop, amount, null);
  });

/** The payment isn't there after all, so the shop owes it again. */
export const takeBackSent = (scope: MedusaContainer, shop: string) =>
  settle(scope, shop, async () => {
    const payment = await waitingPayment(scope, shop);
    if (!payment) return;
    const service = cashService(scope);
    const entries = await service.listCashEntries(
      { payment_id: payment.id },
      { take: 10_000 },
    );
    await service.updateCashEntries(
      entries.map(({ id }) => ({ id, payment_id: null })),
    );
    await service.deleteCashPayments(payment.id);
    return Number(payment.amount);
  });

/** An admin has the money, whether the shop said that it sent it or not. */
export const sayArrived = (scope: MedusaContainer, shop: string, amount: number) =>
  settle(scope, shop, async () => {
    const payment = await waitingPayment(scope, shop);
    if (!payment) return pay(scope, shop, amount, new Date());
    if (cents(payment.amount) !== cents(amount))
      throw refuse("The amount changed a moment ago. Look at it again.");
    await cashService(scope).updateCashPayments({
      id: payment.id,
      arrived_at: new Date(),
    });
  });

/** An admin looked in the bank and found nothing. */
export async function sayMissing(scope: MedusaContainer, shop: string) {
  const amount = await takeBackSent(scope, shop);
  if (amount === undefined) return;
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "seller",
    fields: ["email", "metadata"],
    filters: { id: shop },
  });
  const [seller] = data;
  if (!seller) return;
  tell(scope, {
    to: seller.email,
    subject: `Your ${money(amount)} didn't arrive`,
    text: "You said that you sent your commission on cash, but the market can't find it in its bank account. Look at your own account, and send it again if it came back.",
    button: { label: "See what you owe", url: `${siteUrl}/vendor/payments` },
    footer: "You get this because you have a shop on the market.",
    picture: {
      file: stallPicture(seller.metadata?.awning, "open"),
      background: "#ffce1f",
    },
  });
}

type Debt = {
  id: string;
  name: string;
  open: string;
  orders: string;
  since: Date | null;
  sent: string | null;
  sent_at: Date | null;
  paid_at: Date | null;
  late: string;
};

/** For the office: what every shop owes, those who said they paid first, then the most owed. */
export async function listDebts(scope: MedusaContainer) {
  const [rules, { rows }] = await Promise.all([
    cashRules(scope),
    database(scope).raw<Debt>(
      `select s.id, s.name,
        coalesce(e.open, 0) as open, coalesce(e.orders, 0) as orders, e.since,
        w.amount as sent, w.created_at as sent_at, p.paid_at, coalesce(l.late, 0) as late
      from seller s
      left join (
        select seller_id, sum(amount) as open, min(created_at) as since,
          count(*) filter (where kind = 'sale') as orders
        from cash_entry where payment_id is null and deleted_at is null group by seller_id
      ) e on e.seller_id = s.id
      left join cash_payment w
        on w.seller_id = s.id and w.arrived_at is null and w.deleted_at is null
      left join (
        select seller_id, max(arrived_at) as paid_at from cash_payment
        where arrived_at > now() - make_interval(days => :shown) and deleted_at is null
        group by seller_id
      ) p on p.seller_id = s.id
      left join (
        select os.seller_id, count(distinct o.id) as late
        from "order" o
        join order_order_seller_seller os on os.order_id = o.id and os.deleted_at is null
        join order_fulfillment l on l.order_id = o.id and l.deleted_at is null
        join fulfillment f on f.id = l.fulfillment_id and f.canceled_at is null
        where o.metadata->>'method' = 'cash' and o.status <> 'canceled'
          and o.deleted_at is null and f.shipped_at < now() - make_interval(days => :late)
          and not exists (
            select 1 from cash_entry c
            where c.order_id = o.id and c.kind = 'sale' and c.deleted_at is null
          )
        group by os.seller_id
      ) l on l.seller_id = s.id
      where s.deleted_at is null
        and (e.open <> 0 or w.id is not null or p.paid_at is not null or l.late > 0)
      order by (w.id is not null) desc, coalesce(e.open, 0) desc, s.name`,
      { shown: DAYS_SHOWN, late: LATE_DAYS },
    ),
  ]);
  return {
    ...rules,
    shops: rows.map((row) => ({
      id: row.id,
      name: row.name,
      owed: Number(row.open),
      orders: Number(row.orders),
      since: row.since,
      sent: row.sent === null ? null : { amount: Number(row.sent), at: row.sent_at },
      paid_at: row.paid_at,
      /** Orders with the courier for so long that the shop must have their cash by now. */
      late: Number(row.late),
    })),
  };
}
