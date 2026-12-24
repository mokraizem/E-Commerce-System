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
  is_active: "whether customers see it",
  rank: "place in the list",
};

function detailOf({ action, detail }: LogLine) {
  if (action.endsWith(".create") && !detail.endsWith("%")) return "";
  if (!action.endsWith(".update") || detail.endsWith("%")) return detail;
  return detail
    .split(", ")
    .map((field) => fields[field] ?? field)
    .join(", ");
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
