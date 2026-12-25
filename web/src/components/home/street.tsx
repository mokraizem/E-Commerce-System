"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Stall } from "@/components/stall";
import { dollars, type Product, plural, type Stocked } from "@/lib/market";
import { type AwningId, awnings } from "@/lib/stalls";
import { useDragScroll } from "@/motion/use-drag-scroll";
import { useMiddle } from "@/motion/use-middle";
import { canUse3D } from "@/three/can-use-3d";
import { Arrows } from "./arrows";
import { Search } from "./search";

const Street3D = dynamic(() => import("./street-3d"), { ssr: false });

/** Free places fill the street up to this many stalls. There is always at least one. */
const STREET_LENGTH = 6;

export type StreetStall = {
  id: string;
  href: string;
  name: string;
  awning: AwningId;
  color: string;
  products: Product[];
  closed: boolean;
  line: string;
  /** Shown instead of the line while someone points at the stall. */
  more: string;
};

type Props = {
  stalls: Stocked[];
  /** Every open shop, also those not on the street. */
  count: number;
  /** Where someone opens a shop. */
  openShop: string;
};

export function Street({ stalls: open, count, openShop }: Props) {
  const stalls = useMemo(
    () => [...open.map(toStall), ...freePlaces(open, openShop)],
    [open, openShop],
  );
  const section = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [pointed, setPointed] = useState(-1);
  const [with3D, setWith3D] = useState(false);
  const [live, setLive] = useState(false);
  const middle = useMiddle(row, stalls.length);
  const active = pointed >= 0 ? pointed : middle;
  useDragScroll(row);

  useEffect(() => {
    if (!canUse3D()) return;
    // The page comes first. The stalls turn 3D once the browser has nothing better to do.
    const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 600));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const wait = idle(() => setWith3D(true));
    return () => cancel(wait);
  }, []);

  return (
    <section
      ref={section}
      aria-label="Market street"
      data-live={live}
      className="overflow-hidden bg-sky pt-26"
    >
      <div className="page-width flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <h1 className="text-display text-balance">{headline(count)}</h1>
        {count > 0 && <Search />}
      </div>
      <div className="relative mt-5">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-32 border-t-8 border-[light-dark(#c3beb4,#3a565d)] bg-pavement"
        />
        {/* biome-ignore lint/a11y/useSemanticElements: a row of links, not form fields */}
        <div
          ref={row}
          role="group"
          aria-label="Shops, scrolls sideways"
          className="relative flex snap-x snap-mandatory scrollbar-none gap-7 overflow-x-auto px-[max(20px,calc(50vw-600px))] pt-6 pb-7 select-none pointer-fine:snap-none"
        >
          {stalls.map(
            ({ id, href, name, awning, products, closed, ...stall }, i) => (
              <Link
                key={id}
                href={href}
                draggable={false}
                aria-label={`${name}. ${stall.line}. ${stall.more}`}
                data-active={i === active}
                onMouseEnter={() => setPointed(i)}
                onMouseLeave={() => setPointed(-1)}
                onFocus={() => setPointed(i)}
                onBlur={() => setPointed(-1)}
                className="group w-72.5 flex-none snap-center text-center max-sm:w-[74vw]"
              >
                <span
                  data-picture
                  className={`block transition duration-300 ${live ? "opacity-0" : "group-data-[active=true]:-translate-y-2"}`}
                >
                  <Stall
                    awning={awning}
                    name={name}
                    goods={products}
                    closed={closed}
                    priority={i < 2}
                  />
                </span>
                {/* Both lines keep their place, so nothing jumps. */}
                <span className="mt-3.5 grid font-semibold *:col-start-1 *:row-start-1 *:transition *:duration-300">
                  <span className="group-data-[active=true]:-translate-y-2 group-data-[active=true]:opacity-0">
                    {stall.line}
                  </span>
                  <span className="translate-y-2 opacity-0 group-data-[active=true]:translate-y-0 group-data-[active=true]:opacity-100">
                    {stall.more}
                  </span>
                </span>
              </Link>
            ),
          )}
        </div>
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${live ? "" : "opacity-0"}`}
        >
          {with3D && (
            <Street3D
              stalls={stalls}
              scroller={row}
              section={section}
              active={active}
              onLive={setLive}
            />
          )}
        </div>
      </div>
      <div className="bg-pavement pb-7">
        <div className="page-width flex items-center justify-between gap-4">
          <p>
            <span className="pointer-coarse:hidden">
              {count
                ? "Drag along the street. Point at a stall to see when it packs, press it to go in."
                : "Drag along the street and press the stall you want to open."}
            </span>
            <span className="pointer-fine:hidden">
              {count
                ? "Swipe along the street and press a stall to go in."
                : "Swipe along the street and press the stall you want to open."}
            </span>
          </p>
          <Arrows
            row={row}
            back="Back along the street"
            further="Further along the street"
          />
        </div>
      </div>
    </section>
  );
}

function toStall({ shop, products }: Stocked): StreetStall {
  const { packs, delivery } = shop;
  const facts = [
    packs !== undefined && `Packs in ${plural(packs, "day")}`,
    delivery !== undefined && `delivery ${dollars(delivery)}`,
  ].filter(Boolean);
  return {
    id: shop.id,
    href: `/shops/${shop.handle}`,
    name: shop.name,
    awning: shop.awning,
    color: shop.dot,
    products,
    closed: shop.closed,
    line: shop.closed
      ? "Closed for now"
      : shop.sells.join(", ") || "Newly opened",
    more: shop.closed
      ? "You can still look around"
      : facts.join(", ") ||
        (products.length
          ? plural(products.length, "product")
          : "Nothing on sale yet"),
  };
}

function freePlaces(open: Stocked[], href: string): StreetStall[] {
  const taken = open.map((o) => o.shop.awning);
  const colours = [
    ...awnings.filter((a) => !taken.includes(a.id)),
    ...awnings.filter((a) => taken.includes(a.id)),
  ];
  const free = Math.max(1, STREET_LENGTH - open.length);
  return colours.slice(0, free).map(({ id, dot }) => ({
    id: `free-${id}`,
    href,
    name: "Free stall",
    awning: id,
    color: dot,
    products: [],
    closed: false,
    line: "Nobody sells here yet",
    more: "Open your shop here",
  }));
}

const NUMBERS =
  "No,One,Two,Three,Four,Five,Six,Seven,Eight,Nine,Ten,Eleven,Twelve".split(
    ",",
  );

function headline(count: number) {
  if (!count) return "The first stalls are free to take";
  return (
    <>
      {NUMBERS[count] ?? count} {count === 1 ? "shop" : "shops"},<br />
      one bag
    </>
  );
}
