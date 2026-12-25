"use client";

import Image from "next/image";
import Link from "next/link";
import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { Chip } from "@/components/chip";
import { dollars, type Product, productPath } from "@/lib/market";
import { prefersReducedMotion } from "@/motion/reduced-motion";
import { useDragScroll } from "@/motion/use-drag-scroll";
import { useFlip } from "@/motion/use-flip";
import { useMiddle } from "@/motion/use-middle";
import { Arrows } from "./arrows";

export type OnShelf = Product & { size: NonNullable<Product["size"]> };

export function Shelf({ products: mixed }: { products: OnShelf[] }) {
  // The order is random, so an update from the server must not shuffle what someone is looking at.
  const [products] = useState(mixed);
  const [category, setCategory] = useState<string>();
  const row = useRef<HTMLUListElement>(null);
  const flip = useFlip(row);
  useDragScroll(row);
  usePutDown(row);

  const categories = [...new Set(products.flatMap((p) => p.shop.sells))];
  const shown = category
    ? products.filter((p) => p.shop.sells.includes(category))
    : products;
  const middle = useMiddle(row, shown.length);
  const pick = (next?: string) =>
    flip(() => {
      setCategory(next);
      if (row.current) row.current.scrollLeft = 0;
    });

  return (
    <section
      aria-label="Products at true size"
      className="overflow-hidden pt-22 pb-10"
    >
      <div className="page-width">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-title">Everything at true size</h2>
          <p className="max-w-[40ch]">
            <span className="pointer-coarse:hidden">
              Drag along the shelf. Point at something for its measurements.
            </span>
            <span className="pointer-fine:hidden">
              Swipe along the shelf to see how big things are next to each
              other.
            </span>
          </p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a flex row in every browser */}
          <div
            role="group"
            aria-label="Category"
            className="flex flex-1 flex-wrap gap-2"
          >
            <Chip pressed={!category} onPress={() => pick()}>
              Everything
            </Chip>
            {categories.map((c) => (
              <Chip key={c} pressed={c === category} onPress={() => pick(c)}>
                {c}
              </Chip>
            ))}
          </div>
          <div className="[--arrow:var(--color-fill)] max-sm:hidden">
            <Arrows
              row={row}
              back="Back along the shelf"
              further="Further along the shelf"
            />
          </div>
        </div>
      </div>
      <div className="relative mx-auto mt-4 h-[calc(var(--cm)*56+112px)] max-w-310 [--cm:13px] max-md:[--cm:9px]">
        <div
          aria-hidden="true"
          className="absolute inset-x-5 bottom-28 border-t-3 border-ink"
        >
          {[10, 20, 30, 40, 50].map((cm) => (
            <span
              key={cm}
              className="absolute inset-x-0 border-t border-ink/12 pt-1 text-[13px] text-muted"
              style={{ bottom: `calc(var(--cm) * ${cm})` }}
            >
              {cm} cm
            </span>
          ))}
        </div>
        <ul
          ref={row}
          aria-label="Shelf, scrolls sideways"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the arrow keys need to reach it
          tabIndex={0}
          className="absolute inset-0 flex scrollbar-none items-end gap-[calc(var(--cm)*3)] overflow-x-auto pr-10 pl-22 select-none"
        >
          {shown.map((product, i) => (
            <Item
              key={product.id}
              product={product}
              active={i === middle}
              // The last few would never reach the middle of a phone.
              last={i === shown.length - 1}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

type ItemProps = { product: OnShelf; active: boolean; last: boolean };

function Item({ product, active, last }: ItemProps) {
  const { name, price, image, size, shop } = product;
  return (
    <li
      data-active={active}
      className={`group flex-none ${last ? "pointer-coarse:mr-[40vw]" : ""}`}
      style={
        { "--width": size.width, "--height": size.height } as CSSProperties
      }
    >
      <Link
        href={productPath(product)}
        draggable={false}
        className="block rounded-xl"
      >
        <span
          data-put
          className="relative block h-[calc(var(--cm)*var(--height))] w-[calc(var(--cm)*var(--width))]"
        >
          {/* The lines grow along the sides that they measure. */}
          <span
            aria-hidden="true"
            className="absolute inset-x-0 -top-2 h-0.5 origin-left scale-x-0 bg-ink transition-transform duration-300 group-hover:scale-x-100 group-focus-within:scale-x-100 group-data-[active=true]:scale-x-100"
          />
          <span
            aria-hidden="true"
            className="absolute inset-y-0 -left-2 w-0.5 origin-bottom scale-y-0 bg-ink transition-transform duration-300 group-hover:scale-y-100 group-focus-within:scale-y-100 group-data-[active=true]:scale-y-100"
          />
          <Image
            src={image}
            alt=""
            fill
            sizes="420px"
            draggable={false}
            className="object-fill"
          />
          <span className="absolute bottom-[calc(100%+14px)] left-0 z-2 rounded-full bg-ink px-2.5 py-1 text-small whitespace-nowrap text-paper opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 group-data-[active=true]:opacity-100">
            {size.width} × {size.height} cm
          </span>
        </span>
        <span className="block h-28 pt-3 leading-[1.35] whitespace-nowrap">
          <strong className="font-semibold">{name}</strong>
          <br />
          {dollars(price)}
          <br />
          <span className="flex items-center gap-1.75 text-small">
            <span
              aria-hidden="true"
              className="size-3 rounded-full"
              style={{ background: shop.dot }}
            />
            {shop.name}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** When the shelf comes into view, the goods are put down on it one after the other. */
function usePutDown(row: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = row.current;
    if (!element || prefersReducedMotion()) return;
    let stop = () => {};
    const watcher = new IntersectionObserver(
      async ([entry]) => {
        if (!entry?.isIntersecting) return;
        watcher.disconnect();
        const { animate, stagger } = await import("@/motion/anime");
        const landing = animate(element.querySelectorAll("[data-put]"), {
          y: [-46, 0],
          duration: 620,
          delay: stagger(70),
          ease: "outBounce",
        });
        stop = () => landing.revert();
      },
      { threshold: 0.35 },
    );
    watcher.observe(element);
    return () => {
      watcher.disconnect();
      stop();
    };
  }, [row]);
}
