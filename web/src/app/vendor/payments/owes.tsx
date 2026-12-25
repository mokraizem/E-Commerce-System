"use client";

import * as m from "motion/react-m";
import { type ReactNode, useState, useTransition } from "react";
import { Button } from "@/components/button";
import type { CashLine, ShopCash } from "@/lib/cash";
import { money } from "@/lib/market";
import { useDay } from "@/lib/use-here";
import { saySent, takeBackSent } from "./actions";

const AWAY = "We can't reach the market right now. Try again soon.";

const signed = (amount: number) =>
  amount < 0 ? `− ${money(-amount)}` : money(amount);

const isReturn = ({ note }: CashLine) => note.startsWith("Return ");

function nameOf(line: CashLine) {
  if (line.kind === "sale") return `Order ${line.number}, ${line.who}`;
  return isReturn(line)
    ? `${line.note}, ${line.who}`
    : `Money back for order ${line.number}, ${line.who}`;
}

function aboutOf(line: CashLine) {
  const { kind, cash, goods, amount } = line;
  // Categories can have their own rate, and then one order has no round percentage.
  const rate = goods ? (Math.abs(amount) / goods) * 100 : 0;
  const share = Math.abs(rate - Math.round(rate)) < 0.05 && Math.round(rate);
  if (kind === "back")
    return `You gave ${money(cash)} back, so our ${share ? `${share}%` : "part"} of it comes off.${isReturn(line) ? "" : ` The market wrote: ${line.note}`}`;
  return `You got ${money(cash)} in cash. ${cash === goods ? "All" : money(goods)} of it is for the goods, and ${share ? `${share}% of that` : money(amount)} is ours.${cash === goods ? "" : " Delivery is all yours."}`;
}

function headOf({ owed, sent }: ShopCash) {
  if (owed > 0) return `You owe the market ${money(owed)}`;
  if (sent) return `${money(sent.amount)} is on its way to the market`;
  if (owed < 0) return `The market owes you ${money(-owed)}`;
  return "You owe the market nothing";
}

function aboutAll({ owed, sent, limit }: ShopCash) {
  if (owed >= limit)
    return "Customers can't choose cash in your shop right now. They can again as soon as you send this.";
  if (owed > 0)
    return `That is our commission on the goods that people paid for in cash. At ${money(limit)}, customers can't choose cash in your shop until you have sent it.`;
  if (sent)
    return "You can go on selling. The list starts again with the next order that is paid in cash.";
  if (owed < 0) return "It comes off your commission on the next cash orders.";
  return "When someone pays you in cash, our commission on it shows up here.";
}

type Props = { cash: ShopCash; shop: string; children: ReactNode };

/** The commission on orders that were paid at the door, which the shop sends itself. */
export function Owes({ cash, shop, children }: Props) {
  const { owed, sent, limit, where } = cash;
  const lines = owed || !sent ? cash.lines : sent.lines;
  const day = useDay();
  const [picked, pick] = useState<string>();
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const run = (work: () => Promise<{ error?: string }>) =>
    start(async () => {
      const { error } = await work().catch(() => ({ error: AWAY }));
      setError(error ?? "");
    });

  const open = lines.some((l) => l.id === picked) ? picked : lines[0]?.id;
  const sum = owed || !sent ? owed : sent.amount;
  const added = lines.reduce((all, l) => all + Math.max(0, l.amount), 0);
  const full = Math.max(limit, added);
  return (
    <main className="page-width pt-26 pb-22">
      <h1 className="max-w-[18ch] text-display text-balance">{headOf(cash)}</h1>
      <p
        role="status"
        className="mt-3 mb-8 min-h-14 max-w-[62ch] text-[19px] text-pretty"
      >
        {aboutAll(cash)}
      </p>
      {(lines.length > 0 || sent) && (
        <div className="flex flex-wrap items-start gap-5">
          <section
            aria-label="Commission on cash"
            className="min-w-0 flex-[999_1_560px] rounded-[36px] bg-[#1f46a3] p-7 text-white [--color-focus:#ffce1f] max-sm:basis-full max-sm:p-5"
          >
            <p className="flex flex-wrap justify-between gap-x-4 font-semibold">
              <span>
                {money(Math.max(0, sum))} {owed || !sent ? "so far" : "sent"}
              </span>
              <span>Cash stops at {money(limit)}</span>
            </p>
            {/* The list below does the same with the keyboard. */}
            <div
              aria-hidden="true"
              className="mt-3 mb-5.5 flex h-7 gap-[3px] overflow-hidden rounded-full bg-white/22"
            >
              {lines
                .filter((line) => line.amount > 0)
                .map((line) => (
                  <span
                    key={line.id}
                    data-on={line.id === open}
                    onPointerEnter={() => pick(line.id)}
                    className="min-w-0.5 bg-white transition-colors duration-200 data-[on=true]:bg-sun"
                    style={{ width: `${(line.amount / full) * 100}%` }}
                  />
                ))}
            </div>
            <ul>
              {lines.map((line) => {
                const isOpen = line.id === open;
                return (
                  <li key={line.id} className="border-t border-white/30">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => pick(line.id)}
                      onPointerEnter={(event) =>
                        event.pointerType === "mouse" && pick(line.id)
                      }
                      className="block w-full py-3.5 text-left"
                    >
                      <span className="flex justify-between gap-3 text-[19px] font-semibold">
                        <span className="min-w-0 wrap-anywhere">
                          {nameOf(line)}
                        </span>
                        <span className="whitespace-nowrap tabular-nums">
                          {signed(line.amount)}
                        </span>
                      </span>
                      <m.span
                        initial={false}
                        animate={{
                          height: isOpen ? "auto" : 0,
                          visibility: isOpen ? "visible" : "hidden",
                        }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        className="block overflow-hidden"
                      >
                        <span className="block pt-1">{aboutOf(line)}</span>
                      </m.span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <section
            aria-labelledby="send"
            className="min-w-0 flex-[1_1_340px] scheme-light rounded-[36px] bg-sun p-7 text-[#16140a] max-sm:basis-full max-sm:p-5"
          >
            <h2
              id="send"
              className="text-[26px] leading-[1.1] font-bold tracking-[-0.02em]"
            >
              Send it to the market
            </h2>
            <p className="mt-3 text-[19px] leading-[1.45] wrap-anywhere whitespace-pre-line">
              {where || "The market hasn't written down yet where to send it."}
            </p>
            {where && (
              <p className="text-[19px] leading-[1.45] wrap-anywhere">
                Write “{shop}” on it.
              </p>
            )}
            {sent ? (
              <>
                <p className="mt-5 font-semibold">
                  You sent {money(sent.amount)} on {day(sent.at)}. The market
                  confirms it when it arrives.
                </p>
                <Button
                  look="quiet"
                  disabled={busy}
                  onClick={() => run(takeBackSent)}
                  className="mt-3.5"
                >
                  I haven't sent it
                </Button>
              </>
            ) : (
              owed > 0 && (
                <Button
                  disabled={busy || !where}
                  onClick={() => run(() => saySent(owed))}
                  className="mt-6 min-h-14 text-[19px]"
                >
                  {busy ? "One moment" : `I sent ${money(owed)}`}
                </Button>
              )
            )}
            <p role="alert" className="font-semibold text-alert not-empty:mt-3">
              {error}
            </p>
          </section>
        </div>
      )}
      <div className="mt-18">{children}</div>
    </main>
  );
}
