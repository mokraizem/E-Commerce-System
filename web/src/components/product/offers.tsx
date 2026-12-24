"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Chip } from "@/components/chip";
import { dollars, type Offer, stateOf, totalOf } from "@/lib/market";
import { useFlip } from "@/motion/use-flip";

const words = ["", "One", "Two", "Three", "Four", "Five", "Six"];

const orders = {
  total: {
    name: "Lowest total",
    compare: (a: Offer, b: Offer) => totalOf(a) - totalOf(b),
  },
  fast: {
    name: "Fastest",
    compare: (a: Offer, b: Offer) =>
      (a.shop.arrives ?? 99) - (b.shop.arrives ?? 99),
  },
};

type Props = {
  offers: Offer[];
  chosen: Offer;
  onChoose: (offer: Offer) => void;
};

/** Every shop with this product. The rows change places when they are sorted. */
export function Offers({ offers, chosen, onChoose }: Props) {
  const [by, setBy] = useState<keyof typeof orders>("total");
  const list = useRef<HTMLUListElement>(null);
  const flip = useFlip(list);
  const sorted = offers.toSorted(orders[by].compare);

  return (
    <section aria-label="Shops selling this" className="py-22">
      <div className="page-width">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-title text-balance">
            {words[offers.length] ?? offers.length} shops sell this
          </h2>
          {/* biome-ignore lint/a11y/useSemanticElements: a row of toggles, not form fields */}
          <div role="group" aria-label="Sort shops" className="flex gap-1.5">
            {Object.entries(orders).map(([key, { name }]) => (
              <Chip
                key={key}
                row="sort-shops"
                pressed={key === by}
                onPress={() => flip(() => setBy(key as typeof by))}
              >
                {name}
              </Chip>
            ))}
          </div>
        </div>
        <ul ref={list} className="mt-6 flex flex-col gap-4">
          {sorted.map((offer) => {
            const { id, shop, price, image, size, soldOut } = offer;
            const on = offer.id === chosen.id;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChoose(offer)}
                  style={
                    on
                      ? { background: shop.color, color: shop.onColor }
                      : undefined
                  }
                  className="flex min-h-26 w-full items-center gap-6 rounded-card bg-fill py-3 pr-6 pl-3 text-left transition-colors duration-300 hover:bg-ink/14 max-sm:gap-3 max-sm:pr-4"
                >
                  <span className="grid size-20 flex-none place-items-center overflow-hidden rounded-card-inner bg-white max-sm:hidden">
                    {image && (
                      <Image
                        src={image}
                        alt=""
                        width={160}
                        height={160}
                        className={
                          size
                            ? "size-15 object-contain"
                            : "size-20 object-cover"
                        }
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 pl-2">
                    <strong className="block text-lead leading-tight wrap-anywhere">
                      {shop.name}
                    </strong>
                    {soldOut ? "Sold out" : stateOf(offer)}
                  </span>
                  <span className="text-right">
                    <strong className="block text-[28px] leading-[1.1] tracking-[-0.02em]">
                      {dollars(totalOf(offer))}
                    </strong>
                    {shop.delivery === undefined
                      ? "plus delivery"
                      : `${dollars(price)} + ${dollars(shop.delivery)}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-5">
          Press a shop to buy from it. The large price includes delivery.
        </p>
      </div>
    </section>
  );
}
