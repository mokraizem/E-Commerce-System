"use client";

import { Button } from "@/components/button";
import type { LogLine, LogQuery, Page } from "@/lib/office-types";
import { findLog } from "./actions";
import { ListEnd, Section, When } from "./parts";
import { useList } from "./use-list";

export const wholeLog: LogQuery = {};

const did: Record<string, string> = {
  "sellers.approve": "opened the shop",
  "sellers.suspend": "paused the shop",
  "sellers.unsuspend": "opened again the shop",
  "sellers.update": "changed the shop",
  "applications.decline": "declined the shop",
  "products.hide": "hid the product",
  "products.show": "put back on sale",
  "products.update": "changed the product",
  "products.delete": "deleted the product",
  "offers.price": "changed the price of",
  "customers.block": "blocked",
  "customers.unblock": "unblocked",
  "customers.update": "changed the name of",
  "customers.delete": "deleted the account of",
  "orders.stage": "moved",
  "orders.refund": "gave money back for",
  "orders.call-off": "cancelled",
  "orders.charge": "took the payment for",
  "orders.update": "changed the address of",
  "parcels.update": "moved",
  "parcels.cash": "settled the cash for",
  "goods.create": "added the product",
  "goods.update": "changed the product",
  "goods.delete": "deleted the product",
  "goods.restore": "brought back the product",
  "shops.order": "put the products in another order in",
  "shops.delivery": "changed the delivery of",
  "shops.payments": "set the ways to pay at",
  "shops.rules": "changed how things go back to",
  "shops.messages": "answered a customer for",
  "shops.answers": "changed the ready answers of",
  "boxes.here": "took in",
  "boxes.settle": "gave the money back for",
  "boxes.dispute": "answered for the shop about",
  "problems.decide": "decided about",
  "problems.ask": "asked the shop about",
  "shops.cash": "said that the money is on its way from",
  "cash.create": "changed the rules for commission on cash",
  "cash.arrived": "got the commission on cash from",
  "cash.missing": "didn't find the money of",
  "payment-methods.create": "turned off for the whole market",
  "invites.create": "invited as an admin",
  "invites.delete": "took back the invite of",
  "users.delete": "removed the admin",
  "product-categories.create": "added the category",
  "product-categories.update": "changed the category",
  "product-categories.delete": "deleted the category",
  "commission-rates.create": "set the commission for",
  "commission-rates.update": "changed the commission for",
  "commission-rates.delete": "removed the own commission of",
};

/** What the backend calls the parts that an admin changes here. */
const fields: Record<string, string> = {
  name: "name",
  title: "name",
  description: "text",
  metadata: "awning",
  awning: "awning",
  closed: "whether it is closed for a while",
  is_active: "whether customers see it",
  rank: "place in the list",
  subtitle: "caption",
  about: "text",
  caption: "caption",
  photos: "photos",
  hidden: "whether it is on sale",
  category: "category",
  stock: "stock",
};

/** What a stage of an order is called here. */
const stages: Record<string, string> = {
  waiting: "back to be packed",
  packed: "packed",
  sent: "with the courier",
  delivered: "at the door",
};

function detailOf({ action, detail }: LogLine) {
  if (stages[detail]) return stages[detail];
  if (action === "customers.update" || action === "orders.update") return "";
  if (["shops.order", "shops.delivery", "shops.rules"].includes(action))
    return "";
  if (["shops.messages", "boxes.here", "boxes.settle"].includes(action))
    return "";
  if (action === "payment-methods.create")
    return detail === "none" ? "nothing, everything is on" : detail;
  if (action.endsWith(".create") && !detail.endsWith("%")) return "";
  if (!action.endsWith(".update") || detail.endsWith("%")) return detail;
  return (
    detail
      .split(", ")
      // Always sent along with a name, so that the address stays the same.
      .filter((field) => field !== "handle")
      .map((field) => fields[field] ?? field)
      .join(", ")
  );
}

export function Log({ first }: { first: Page<LogLine> }) {
  const list = useList(findLog, first, wholeLog);
  const { subject } = list.query;
  return (
    <Section
      id="log"
      title={subject ? `What happened to ${subject.name}` : "What admins did"}
      tools={
        subject && (
          <Button look="quiet" onClick={() => list.search({})}>
            Show everything
          </Button>
        )
      }
    >
      <ol aria-label="Log" className="border-t-2 border-ink">
        {list.items.map((line) => {
          const detail = detailOf(line);
          const { subjectId: id, subject: name } = line;
          return (
            <li
              key={line.id}
              className="flex flex-wrap items-baseline gap-x-5 border-b border-ink/15 py-3"
            >
              <span className="w-32 text-muted">
                <When at={line.at} time />
              </span>
              <span className="min-w-0 grow basis-80 wrap-anywhere">
                {line.admin} {did[line.action] ?? line.action}{" "}
                {id && !subject ? (
                  <button
                    type="button"
                    title={`See everything that happened to ${name}`}
                    onClick={() => list.search({ subject: { id, name } })}
                    className="font-bold underline decoration-ink/30 decoration-2 underline-offset-4 hover:decoration-ink"
                  >
                    {name}
                  </button>
                ) : (
                  <strong>{name}</strong>
                )}
                {detail && `: ${detail}`}
              </span>
            </li>
          );
        })}
      </ol>
      <ListEnd
        shown={list.items.length}
        count={list.count}
        failed={list.failed}
        empty="Nothing yet. Every change you make here is written down with your name."
        onMore={list.more}
      />
    </Section>
  );
}
