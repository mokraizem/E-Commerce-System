"use client";

import * as m from "motion/react-m";
import { useState } from "react";
import { dollars, plural, type Shop } from "@/lib/market";

/** What a customer wants to know first. It opens by pointing or pressing. */
export function Buying({ shop }: { shop: Shop }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="flex-[1_1_440px] max-sm:basis-full">
      <h2 className="text-[40px] leading-[1.05] font-bold tracking-[-0.02em] text-balance wrap-anywhere">
        Buying from {shop.name}
      </h2>
      <ul className="mt-4">
        {factsOf(shop).map(([title, text], i) => (
          <li key={title} className="border-b border-ink/18">
            <button
              type="button"
              aria-expanded={i === open}
              onClick={() => setOpen(i)}
              onPointerEnter={({ pointerType }) =>
                pointerType === "mouse" && setOpen(i)
              }
              className="group flex min-h-14 w-full items-center justify-between gap-4 py-3.5 text-left text-[19px] font-bold"
            >
              {title}
              <span
                aria-hidden="true"
                className="relative size-4 flex-none before:absolute before:inset-x-0 before:top-1.75 before:h-0.5 before:bg-ink after:absolute after:inset-y-0 after:left-1.75 after:w-0.5 after:bg-ink after:transition-transform after:duration-300 group-aria-expanded:after:scale-y-0"
              />
            </button>
            <m.div
              initial={false}
              animate={{
                height: i === open ? "auto" : 0,
                opacity: i === open ? 1 : 0,
                visibility: i === open ? "visible" : "hidden",
              }}
              transition={{ duration: 0.3, ease: [0.3, 0.9, 0.4, 1] }}
              className="overflow-hidden"
            >
              <p className="max-w-[56ch] pb-4">{text}</p>
            </m.div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function factsOf(shop: Shop): [title: string, text: string][] {
  const { name, packs, arrives, delivery, returns } = shop;
  const sent =
    packs !== undefined &&
    (packs ? `Packed within ${plural(packs, "day")}.` : "Packed the same day.");
  const there =
    arrives !== undefined &&
    `It arrives in about ${plural(arrives, "day")} after you order.`;
  return [
    [
      "When it is sent",
      [sent, there].filter(Boolean).join(" ") ||
        `${name} hasn't said yet. Ask before you order.`,
    ],
    [
      "What delivery costs",
      delivery === undefined
        ? `${name} hasn't said yet. You see it before you pay.`
        : delivery
          ? `${dollars(delivery)} for everything you buy from this shop, however many things that is.`
          : "Nothing. This shop delivers for free.",
    ],
    [
      "How you can pay",
      `${name} chooses which ways to pay it takes, so other shops can differ. You pick one of them when you check out.`,
    ],
    [
      "Sending something back",
      returns
        ? `You have ${plural(returns, "day")}. The parcel goes back to ${name}, and you are refunded when it arrives.`
        : `Ask ${name} how it handles returns before you order.`,
    ],
    [
      "If something goes wrong",
      "Write to the shop first. If you cannot agree, we step in and decide.",
    ],
  ];
}
