"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { type Debt, LIMITS, type MarketCash } from "@/lib/cash";
import { inWords, money, plural } from "@/lib/market";
import { useDay } from "@/lib/use-here";
import { confirmCash, missCash, saveCashRules } from "./actions";
import { Problem, Section, useChange } from "./parts";

const listOf = new Intl.ListFormat("en", { type: "conjunction" });

function statusOf(shops: Debt[]) {
  const names = shops.filter((s) => s.sent).map((s) => s.name);
  if (names.length)
    return `${listOf.format(names)} sent you money. Look at your bank account, then say that it arrived.`;
  if (shops.some((s) => s.owed > 0))
    return "Shops get this money at the door and send you your part of it.";
  return "No shop owes you anything. When one gets cash at the door, your part of it shows up here.";
}

/** What the shops owe for orders that were paid at the door. */
export function Cash({ saved }: { saved: MarketCash }) {
  const { shops, limit, where } = saved;
  const [news, setNews] = useState("");
  return (
    <Section id="cash" title="Commission on cash">
      <p role="status" className="mb-5 max-w-[62ch] text-[19px]">
        {news || statusOf(shops)}
      </p>
      {shops.length > 0 && (
        <ul aria-label="What shops owe" className="border-t-2 border-ink">
          {shops.map((shop) => (
            <Row key={shop.id} shop={shop} limit={limit} onNews={setNews} />
          ))}
        </ul>
      )}
      {/* What was saved starts the form again. */}
      <Rules key={`${limit} ${where}`} limit={limit} where={where} />
    </Section>
  );
}

type RowProps = {
  shop: Debt;
  limit: number;
  onNews: (text: string) => void;
};

function Row({ shop, limit, onNews }: RowProps) {
  const { id, name, owed, sent } = shop;
  const { error, busy, run } = useChange();
  const day = useDay();
  const isOver = owed >= limit;
  const lineOf = () => {
    if (sent)
      return `Says that it sent ${money(sent.amount)} on ${day(sent.at)}${owed > 0 ? `, and owes ${money(owed)} since then` : ""}`;
    if (isOver) return "Over the limit. Customers can't choose cash there now";
    if (owed > 0 && shop.since)
      return `${inWords(shop.orders)} cash ${shop.orders === 1 ? "order" : "orders"} since ${day(shop.since)}`;
    if (owed < 0) return "Comes off its commission on the next cash orders";
    return shop.paid_at && `Paid on ${day(shop.paid_at)}`;
  };
  const amount = sent?.amount ?? owed;
  const arrived = () =>
    run(
      () => confirmCash(id, amount),
      () => onNews(`${name} paid ${money(amount)}.`),
    );
  // What it says that it sent comes first, because that waits for an answer.
  const text = amount ? money(amount) : "Nothing owed";
  const part = Math.max(0, Math.min(1, amount / limit));
  return (
    <li className="flex flex-wrap items-center gap-x-7 gap-y-3.5 border-b border-ink/15 py-4.5">
      <div className="min-w-0 flex-[999_1_420px] max-sm:basis-full">
        <div className="flex justify-between gap-4 text-lead font-bold">
          <strong className="min-w-0 wrap-anywhere">{name}</strong>
          <strong className="whitespace-nowrap tabular-nums">{text}</strong>
        </div>
        <div
          aria-hidden="true"
          className="mt-2.5 mb-2 h-3 overflow-hidden rounded-full bg-fill"
        >
          <span
            data-over={isOver}
            className="block h-full w-full origin-left rounded-full bg-[light-dark(#1f46a3,#7fa4f5)] transition-transform duration-400 ease-settle data-[over=true]:bg-[light-dark(#c23321,#ff8a75)]"
            style={{ transform: `translateX(${(part - 1) * 100}%)` }}
          />
        </div>
        <p className="text-muted">{lineOf()}</p>
        {shop.late > 0 && (
          <p className="text-muted">
            {plural(shop.late, "cash order")} left over two weeks ago, and the
            shop hasn't said if it got the money
          </p>
        )}
        <Problem>{error}</Problem>
      </div>
      <div className="flex flex-wrap justify-end gap-2 sm:min-w-75">
        {sent ? (
          <>
            <Button disabled={busy} onClick={arrived} className="min-h-12">
              It arrived
            </Button>
            <Button
              look="quiet"
              disabled={busy}
              onClick={() =>
                run(
                  () => missCash(id),
                  () =>
                    onNews(`${name} gets an email that the money isn't there.`),
                )
              }
              className="min-h-12"
            >
              Not there
            </Button>
          </>
        ) : (
          owed > 0 && (
            <Button
              look="quiet"
              disabled={busy}
              onClick={arrived}
              className="min-h-12"
            >
              They paid
            </Button>
          )
        )}
      </div>
    </li>
  );
}

function Rules(saved: { limit: number; where: string }) {
  const [limit, setLimit] = useState(saved.limit);
  const [where, setWhere] = useState(saved.where);
  const { error, busy, run } = useChange();
  const isNew = limit !== saved.limit || where.trim() !== saved.where;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveCashRules(limit, where));
      }}
      className="mt-11"
    >
      <div className="flex flex-wrap items-end gap-x-12 gap-y-6">
        <label className="flex-[1_1_360px] max-sm:basis-full">
          <span className="block font-semibold">
            Cash stops in a shop that owes
          </span>
          <span className="flex h-14 items-center gap-4">
            <input
              type="range"
              {...LIMITS}
              value={limit}
              aria-valuetext={money(limit)}
              onChange={(event) => setLimit(Number(event.target.value))}
              className="min-w-0 grow"
            />
            <strong className="min-w-23 text-2xl tabular-nums">
              {money(limit)}
            </strong>
          </span>
        </label>
        <TextField
          label="Where shops send it. They read this on their Payments page"
          placeholder="Bank, name and account number"
          value={where}
          maxLength={500}
          onChange={(event) => setWhere(event.target.value)}
          className="flex-[2_1_480px] [--color-field:var(--color-fill)] max-sm:basis-full"
        />
      </div>
      {isNew && (
        <Button type="submit" disabled={busy} className="mt-4">
          {busy ? "One moment" : "Save"}
        </Button>
      )}
      <Problem>{error}</Problem>
    </form>
  );
}
