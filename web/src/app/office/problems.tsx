"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/button";
import { money } from "@/lib/market";
import type { Dispute } from "@/lib/office-types";
import { nameOf, reasons, sumOf } from "@/lib/returns";
import { askAboutProblem, decideProblem } from "./actions";
import { PANEL, Reason, Section, When } from "./parts";

/** Returns that a shop and a customer don't agree about. An admin decides. */
export function Problems({ problems }: { problems: Dispute[] }) {
  return (
    <Section id="problems" title="Reported problems">
      {problems.length ? (
        <ul aria-label="Reported problems" className="border-t-2 border-ink">
          <AnimatePresence initial={false}>
            {problems.map((problem) => (
              <m.li
                key={problem.id}
                aria-label={`Return ${problem.number}`}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-clip border-b border-ink/15 [overflow-clip-margin:4px]"
              >
                <Row problem={problem} />
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <p>
          Shops and customers agree about everything. When they don't, you
          decide here.
        </p>
      )}
    </Section>
  );
}

const lines = {
  customer: {
    title: "Refund the buyer",
    label: "Why? The buyer and the shop read this.",
    reasons: [
      "The photo shows the damage",
      "The shop had the box for more than a week",
      "This is not what was ordered",
    ],
  },
  shop: {
    title: "The shop is right",
    label: "Why? The buyer and the shop read this.",
    reasons: [
      "The box came back empty",
      "It was used and can't be sold again",
      "Something else was in the box",
    ],
  },
  ask: {
    title: "Ask the shop",
    label: "Your question. Only the shop reads it.",
    reasons: [
      "Can you send a photo of what was in the box?",
      "When did the box arrive?",
      "Did you open the box?",
    ],
  },
};
type Way = keyof typeof lines;

function Row({ problem }: { problem: Dispute }) {
  const { id, number, shop, customer, order, items, claim, question } = problem;
  const [open, setOpen] = useState<Way>();
  const sum = money(sumOf(problem), problem.currency);
  return (
    <div className="flex flex-wrap gap-x-8 gap-y-5 py-6">
      <div className="min-w-0 flex-[1_1_440px] max-sm:basis-full">
        <strong className="block text-[19px] wrap-anywhere">
          {customer.name} and {shop.name} don't agree about {sum}
        </strong>
        <p className="text-muted wrap-anywhere">
          Return {number} of order {order}, {customer.email}
          {problem.sent_at && (
            <>
              , sent <When at={problem.sent_at} />
            </>
          )}
        </p>
        <ul className="mt-4 flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id} className="flex gap-3.5">
              {item.image && (
                <Image
                  src={item.image}
                  alt=""
                  width={128}
                  height={128}
                  className="size-16 flex-none rounded-card-inner bg-fill object-cover"
                />
              )}
              <span className="min-w-0 wrap-anywhere">
                <strong className="block">{nameOf(item)}</strong>
                {reasons[item.reason]}
                {item.note && `: ${item.note}`}
              </span>
              {item.photo && (
                <a
                  href={item.photo}
                  target="_blank"
                  className="ml-auto flex-none transition-transform duration-300 ease-settle hover:scale-108"
                  rel="noopener"
                >
                  <Image
                    src={item.photo}
                    alt={`Photo from ${customer.name}`}
                    width={160}
                    height={128}
                    className="h-16 w-20 rounded-card-inner bg-fill object-cover"
                  />
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0 flex-[1_1_360px] max-sm:basis-full">
        <p className="text-[19px] whitespace-pre-line wrap-anywhere">
          <strong>
            {problem.claimed_by === "customer" ? customer.name : shop.name}:
          </strong>{" "}
          {claim}
        </p>
        {question && (
          <p className="mt-2 font-semibold wrap-anywhere">
            Waiting for the shop. You asked: {question}
          </p>
        )}
        {open ? (
          <div className="mt-4">
            <Reason
              key={open}
              className={PANEL}
              title={lines[open].title}
              label={lines[open].label}
              reasons={lines[open].reasons}
              button={
                open === "customer"
                  ? `Give ${sum} back`
                  : open === "shop"
                    ? "Close it without money"
                    : "Send the question"
              }
              onBack={() => setOpen(undefined)}
              onSend={(text) =>
                open === "ask"
                  ? askAboutProblem(id, text)
                  : decideProblem(id, open, text)
              }
              onSent={() => setOpen(undefined)}
            />
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(lines) as Way[]).map((way) => (
              <Button key={way} look="quiet" onClick={() => setOpen(way)}>
                {lines[way].title}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
