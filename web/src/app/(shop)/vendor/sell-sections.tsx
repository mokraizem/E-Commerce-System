"use client";

import { type CSSProperties, useState } from "react";
import { dollars } from "@/lib/market";

/** The commission is the percentage the market takes. */
export function WhatYouKeep({ commission }: { commission: number }) {
  const [price, setPrice] = useState(120);
  const cut = (price * commission) / 100;
  return (
    <section
      aria-label="What you keep"
      className="scheme-light bg-sun py-20 text-ink"
    >
      <div className="page-width">
        <h2 className="max-w-[18ch] text-[clamp(36px,5vw,64px)] leading-[1.05] font-bold tracking-[-0.02em] text-balance">
          Sell something for {dollars(price)} and {dollars(price - cut)} is
          yours
        </h2>
        <label className="mt-8 block font-semibold">
          Slide to change the price
          <input
            type="range"
            min={10}
            max={500}
            step={10}
            value={price}
            onChange={(event) => setPrice(Number(event.target.value))}
            style={
              { "--fill": `${((price - 10) / 490) * 100}%` } as CSSProperties
            }
            className="mt-2 block w-full max-w-180"
          />
        </label>
        <div className="mt-4 flex h-18 overflow-hidden rounded-card-inner font-bold">
          <span
            style={{ flexGrow: 100 - commission }}
            className="flex items-center bg-ink px-5 text-paper"
          >
            You keep {dollars(price - cut)}
          </span>
          <span
            style={{ flexGrow: commission }}
            className="flex min-w-29 items-center bg-raised px-3.5"
          >
            We take {dollars(cut)}
          </span>
        </div>
        <p className="mt-4 max-w-[60ch]">
          There is no monthly fee. If nothing sells, you pay nothing.
        </p>
      </div>
    </section>
  );
}

const steps = [
  {
    name: "We check your shop",
    text: "A person reads it. We look for real products, clear photos and a way to reach you.",
  },
  {
    name: "You choose how to be paid",
    text: "Turn on card, PayPal, cash on delivery, or all of them. Customers can only pay you in the ways you turn on.",
  },
  {
    name: "You add products",
    text: "Photos, a price, how many you have, and the size in centimetres so it can stand on the shelf.",
  },
  {
    name: "An order arrives",
    text: "You see only your part of the order, with the address and a label to print.",
  },
  {
    name: "You get paid",
    text: "Our commission is taken from each sale, and the rest is yours.",
  },
];

export function HowItGoes() {
  const [open, setOpen] = useState(0);
  return (
    <section aria-label="How it goes" className="py-22">
      <div className="page-width flex flex-wrap gap-x-18 gap-y-6">
        <h2 className="flex-[1_1_320px] text-title text-balance">
          From this form to your first sale
        </h2>
        <ol className="flex-[1_1_480px] max-sm:basis-full">
          {steps.map(({ name, text }, i) => (
            <li key={name} className="border-b border-ink/15">
              <button
                type="button"
                aria-expanded={open === i}
                onClick={() => setOpen(i)}
                onMouseEnter={() => setOpen(i)}
                className="flex w-full gap-5 py-4 text-left"
              >
                <strong className="min-w-7 text-[28px] leading-[1.1]">
                  {i + 1}
                </strong>
                <span>
                  <strong className="text-lead">{name}</strong>
                  {open === i && <span className="mt-1 block">{text}</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
