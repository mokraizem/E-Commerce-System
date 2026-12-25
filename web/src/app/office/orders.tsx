"use client";

import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { TextField } from "@/components/text-field";
import { countryName, money, signOf } from "@/lib/market";
import type { Order, OrderQuery, OrderState } from "@/lib/office-types";
import {
  cancelOrder,
  chargeOrder,
  moveOrder,
  refundOrder,
  saveAddress,
} from "./actions";
import {
  Fold,
  ListEnd,
  PANEL,
  Problem,
  Reason,
  Search,
  Section,
  useChange,
  When,
} from "./parts";
import { Route, stageNames } from "./route-line";
import { type List, TYPING } from "./use-list";

export const allOrders: OrderQuery = { words: "" };

const states: Record<OrderState, string> = {
  ...stageNames,
  cancelled: "Cancelled",
};

const cancelReasons = [
  "The shop can't send it",
  "You asked us to cancel it",
  "The address can't be right",
];
const refundReasons = [
  "It never arrived",
  "It arrived broken",
  "It was not what the shop showed",
  "You sent it back",
];

const round = (amount: number) => Math.round(amount * 100) / 100;

function moneyOf(order: Order) {
  const { total, paid, refunded, owed, cash, state } = order;
  if (owed) return "Not paid yet";
  if (cash && !paid && state !== "cancelled") return "Pays in cash at the door";
  if (!paid) return "Nothing was paid";
  if (!refunded) return `Paid ${money(paid, order.currency)}`;
  return refunded >= total
    ? `${money(refunded, order.currency)} given back`
    : `Paid ${money(paid, order.currency)}, ${money(refunded, order.currency)} given back`;
}

export function Orders({ list }: { list: List<Order, OrderQuery> }) {
  const { query, search } = list;
  const { customer } = query;
  const [opened, setOpened] = useState("");
  return (
    <Section
      id="orders"
      title={customer ? `Orders of ${customer.name}` : "Orders"}
      tools={
        <Search
          label="Find an order"
          value={query.words}
          onSearch={(words) => search({ ...query, words }, TYPING)}
        />
      }
    >
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Chip
          pressed={!query.state}
          onPress={() => search({ ...query, state: undefined })}
        >
          All
        </Chip>
        {Object.entries(states).map(([state, name]) => (
          <Chip
            key={state}
            pressed={query.state === state}
            onPress={() => search({ ...query, state: state as OrderState })}
          >
            {name}
          </Chip>
        ))}
        {customer && (
          <Button
            look="quiet"
            onClick={() => search({ ...query, customer: undefined })}
          >
            Show every customer
          </Button>
        )}
      </div>
      <ul aria-label="Orders" className="border-t-2 border-ink">
        {list.items.map((order) => (
          <OrderRow
            key={order.id}
            order={order}
            opened={opened === order.id}
            onToggle={() => setOpened(opened === order.id ? "" : order.id)}
          />
        ))}
      </ul>
      <ListEnd
        shown={list.items.length}
        count={list.count}
        failed={list.failed}
        empty={
          query.words || query.state || customer
            ? "No order fits this search."
            : "Nobody has bought anything yet."
        }
        onMore={list.more}
      />
    </Section>
  );
}

type RowProps = { order: Order; opened: boolean; onToggle: () => void };

function OrderRow({ order, opened, onToggle }: RowProps) {
  const { number, state, items, shop, customer, total, at, owed } = order;
  const goods = items.map(
    ({ count, name }) => `${count > 1 ? `${count} × ` : ""}${name}`,
  );
  const stopped = state === "cancelled";
  return (
    <li
      aria-label={`Order ${number}`}
      className="border-b border-ink/15 transition-colors hover:border-ink"
    >
      <button
        type="button"
        aria-expanded={opened}
        onClick={onToggle}
        className="flex min-h-21 w-full items-center gap-4 rounded-card-inner py-2.5 text-left"
      >
        <span
          className={`size-16 flex-none overflow-hidden rounded-card-inner bg-fill ${stopped ? "opacity-45 grayscale" : ""}`}
        >
          {items[0]?.image && (
            <Image
              src={items[0].image}
              alt=""
              width={128}
              height={128}
              className="size-full object-cover"
            />
          )}
        </span>
        <span className="min-w-0 grow">
          <strong className="block truncate">{goods.join(", ")}</strong>
          <span className="block truncate text-muted">
            Order {number}, {shop.name} to {customer.email}
          </span>
        </span>
        <span className="text-muted max-lg:hidden">
          <When at={at} time />
        </span>
        <span className="flex flex-none flex-col items-end sm:w-40">
          <strong className={stopped ? "line-through" : ""}>
            {money(total, order.currency)}
          </strong>
          <span className={owed ? "font-semibold text-alert" : "text-muted"}>
            {owed ? "Not paid yet" : states[state]}
          </span>
        </span>
      </button>
      {opened && (
        <Fold>
          <OrderDetails order={order} />
        </Fold>
      )}
    </li>
  );
}

function OrderDetails({ order }: { order: Order }) {
  const { id, state, paid, refunded, owed, items, delivery, shop } = order;
  const [open, setOpen] = useState<"" | "refund" | "cancel">("");
  const { error, busy, run } = useChange();
  const inShop = state === "waiting" || state === "packed";
  const left = round(paid - refunded);
  const close = () => setOpen("");

  return (
    <div className="flex flex-col gap-5 pt-2 pb-8">
      {state === "cancelled" ? (
        <p>This order was cancelled. {moneyOf(order)}.</p>
      ) : (
        <Route
          stage={state}
          busy={busy}
          onMove={(to) => run(() => moveOrder(id, to))}
        />
      )}
      <Problem>{error}</Problem>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 grow basis-80">
          <ul>
            {items.map(({ id, name, finish, count, price }) => (
              <li key={id} className="flex justify-between gap-4 py-1">
                <span className="min-w-0">
                  {count} × {finish ? `${name}, ${finish.toLowerCase()}` : name}
                </span>
                <span className="tabular-nums">
                  {money(count * price, order.currency)}
                </span>
              </li>
            ))}
            <li className="flex justify-between gap-4 py-1">
              Delivery
              <span className="tabular-nums">
                {money(delivery, order.currency)}
              </span>
            </li>
            <li className="mt-1 flex justify-between gap-4 border-t border-ink/15 pt-2 font-bold">
              {moneyOf(order)}
              <span className="tabular-nums">
                {money(order.total, order.currency)}
              </span>
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {owed && (
              <Button
                disabled={busy}
                onClick={() => run(() => chargeOrder(id))}
              >
                Take the payment
              </Button>
            )}
            {left > 0 && (
              <Button
                look="quiet"
                aria-expanded={open === "refund"}
                onClick={() => setOpen(open === "refund" ? "" : "refund")}
              >
                Give money back
              </Button>
            )}
            {inShop && (
              <Button
                look="quiet"
                aria-expanded={open === "cancel"}
                onClick={() => setOpen(open === "cancel" ? "" : "cancel")}
              >
                Cancel the order
              </Button>
            )}
          </div>
        </div>
        <Address order={order} editable={inShop} />
      </div>
      {open === "refund" && left > 0 && (
        // A new amount given back starts the form again.
        <Refund key={refunded} order={order} left={left} onBack={close} />
      )}
      {open === "cancel" && inShop && (
        <Reason
          title={`Why do you cancel order ${order.number}?`}
          label={`The customer and ${shop.name} get this by email`}
          reasons={cancelReasons}
          button={
            order.cash ? "Cancel it" : "Cancel it and give the money back"
          }
          onBack={close}
          onSend={(reason) => cancelOrder(id, reason)}
          onSent={close}
        />
      )}
    </div>
  );
}

type RefundProps = { order: Order; left: number; onBack: () => void };

/** Picks everything, one thing or the delivery, or takes any amount. */
function Refund({ order, left, onBack }: RefundProps) {
  const { id, refunded, items, delivery } = order;
  const [amount, setAmount] = useState(left.toFixed(2));
  const parts = [
    { name: refunded ? "All that is left" : "Everything", price: left },
    ...items.map(({ name, price }) => ({ name: `One ${name}`, price })),
    { name: "Delivery", price: delivery },
  ].filter(({ price }) => price > 0 && price <= left);
  return (
    <Reason
      title={
        order.cash
          ? `How much does ${order.shop.name} give back in cash?`
          : "How much goes back?"
      }
      label="Why? The customer gets this by email"
      reasons={refundReasons}
      button={`Give back ${signOf(order.currency)}${amount || "0"}`}
      onBack={onBack}
      onSend={(reason) => refundOrder(id, { amount, refunded, reason })}
      onSent={onBack}
    >
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {parts.map(({ name, price }) => (
          <Chip
            key={name}
            pressed={Number(amount) === price}
            onPress={() => setAmount(price.toFixed(2))}
          >
            {name}, {money(price, order.currency)}
          </Chip>
        ))}
      </div>
      <TextField
        label={`Amount in ${signOf(order.currency)}, up to ${left.toFixed(2)}`}
        inputMode="decimal"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        className="mt-3 max-w-80"
      />
    </Reason>
  );
}

function Address({ order, editable }: { order: Order; editable: boolean }) {
  const { id, address, customer, number } = order;
  const [saved, setSaved] = useState(false);
  const { error, busy, run } = useChange();
  if (!editable)
    return (
      <address className="grow basis-72 not-italic">
        {address.name}
        <br />
        {address.street}
        <br />
        {address.postcode} {address.city}
        <br />
        {countryName(address.country)}
        <br />
        {customer.email}
      </address>
    );
  return (
    <form
      aria-label={`Address of order ${number}`}
      onChange={() => setSaved(false)}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        run(
          () => saveAddress(id, form),
          () => setSaved(true),
        );
      }}
      className={`${PANEL} grid min-w-0 grow basis-80 grid-cols-2 gap-2`}
    >
      <TextField
        label="Goes to"
        name="name"
        defaultValue={address.name}
        className="col-span-2"
      />
      <TextField
        label="Street"
        name="street"
        defaultValue={address.street}
        className="col-span-2"
      />
      <TextField
        label="Postcode"
        name="postcode"
        defaultValue={address.postcode}
      />
      <TextField label="City" name="city" defaultValue={address.city} />
      <div className="col-span-2 flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving" : "Save the address"}
        </Button>
        <span role="status">{saved && "Saved."}</span>
      </div>
      <Problem>{error}</Problem>
    </form>
  );
}
