"use client";

import type { PanInfo } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { footprint, TrueSize } from "@/components/true-size";
import { countOf, useBag } from "@/lib/bag";
import { useCanShop } from "@/lib/can-shop";
import {
  money,
  type Product,
  productPath,
  type Shop,
  whyNot,
} from "@/lib/market";
import { paintOf } from "@/lib/stalls";
import { useMiddle } from "@/motion/use-middle";

type Props = { shop: Shop; products: Product[] };

/** The shop's goods at true size on a wooden counter. They can be set in another order to compare them. */
export function Counter({ shop, products }: Props) {
  const [order, setOrder] = useState(() => products.map((p) => p.id));
  const [canDrag, setCanDrag] = useState(false);
  const { items, add } = useBag();
  const row = useRef<HTMLUListElement>(null);
  const middle = useMiddle(row, products.length);
  // A finger scrolls the counter, so only a mouse picks things up.
  useEffect(() => setCanDrag(matchMedia("(pointer: fine)").matches), []);

  const goods = order.flatMap((id) => products.find((p) => p.id === id) ?? []);
  const tallest = Math.max(10, ...goods.map((p) => footprint(p).height));

  function move(id: string, step: -1 | 1) {
    const from = order.indexOf(id);
    const other = order[from + step];
    if (other === undefined) return;
    const next = [...order];
    next[from] = other;
    next[from + step] = id;
    setOrder(next);
  }

  return (
    <section
      aria-label="On the counter"
      style={paintOf(shop)}
      className="overflow-hidden bg-(--tint) pt-18"
    >
      <div className="page-width flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-title">On the counter</h2>
        <p className="max-w-[40ch]">
          {!goods.length ? (
            "Nothing is on sale yet."
          ) : (
            <>
              <span className="pointer-coarse:hidden">
                Pick things up and set them side by side. Press the name to see
                one closely.
              </span>
              <span className="pointer-fine:hidden">
                Everything stands here at its true size. Press one to see it
                closely.
              </span>
            </>
          )}
        </p>
      </div>
      <ul
        ref={row}
        aria-label="Counter, scrolls sideways"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the arrow keys need to reach it
        tabIndex={0}
        style={{ "--tall": Math.min(tallest, 60) + 5 } as CSSProperties}
        className="flex scrollbar-none overflow-x-auto bg-[linear-gradient(to_top,#b98a5a_178px,#cfa273_178px,#cfa273_188px,transparent_188px)] px-(--page-margin) pt-6 [--cm:15px] [--page-margin:20px] max-md:[--cm:10px]"
      >
        {goods.map((product, i) => (
          <Item
            key={product.id}
            product={product}
            canDrag={canDrag}
            active={i === middle}
            inBag={countOf(items, product.id)}
            onAdd={() => add(product)}
            onMove={(step) => move(product.id, step)}
          />
        ))}
      </ul>
    </section>
  );
}

type ItemProps = {
  product: Product;
  canDrag: boolean;
  active: boolean;
  inBag: number;
  onAdd: () => void;
  onMove: (step: -1 | 1) => void;
};

const spring = { type: "spring", bounce: 0.25, duration: 0.45 } as const;

function Item(props: ItemProps) {
  const { product, canDrag, active, inBag, onAdd, onMove } = props;
  const { name, price, condition } = product;
  const refused = whyNot(product);
  const canShop = useCanShop();
  const item = useRef<HTMLLIElement>(null);
  const dragged = useRef(false);

  /** Changes places once the pointer is past the middle of a neighbour. */
  const onDrag = (_: unknown, { point, delta }: PanInfo) => {
    const x = point.x - scrollX;
    const middle = (side?: Element | null) => {
      const box = side?.getBoundingClientRect();
      return box && box.left + box.width / 2;
    };
    const before = middle(item.current?.previousElementSibling);
    const after = middle(item.current?.nextElementSibling);
    if (delta.x < 0 && before !== undefined && x < before) onMove(-1);
    if (delta.x > 0 && after !== undefined && x > after) onMove(1);
  };

  return (
    <m.li
      ref={item}
      layout="position"
      drag={canDrag}
      dragSnapToOrigin
      dragMomentum={false}
      transition={spring}
      whileDrag={{ scale: 1.04, zIndex: 2 }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDrag={onDrag}
      // The click that ends a drag comes right after it, and must not open the page.
      onDragEnd={() => setTimeout(() => (dragged.current = false))}
      onClickCapture={(event) => {
        if (dragged.current) event.preventDefault();
      }}
      data-active={active}
      className="group relative flex flex-none flex-col items-center px-[calc(var(--cm)*2.2)] first:ml-auto last:mr-auto pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing"
    >
      <Link
        href={productPath(product)}
        draggable={false}
        tabIndex={-1}
        aria-hidden="true"
        className="flex h-[calc(var(--cm)*var(--tall))] items-end transition-transform duration-300 ease-settle group-hover:-translate-y-2.5 group-data-[active=true]:-translate-y-2.5"
      >
        <TrueSize product={product} />
      </Link>
      <div className="flex h-47 w-max max-w-60 min-w-36 flex-col items-center pt-7 text-center text-[#1b1207]">
        <Link
          href={productPath(product)}
          draggable={false}
          className="line-clamp-2 text-[19px] leading-[1.2] font-bold hover:underline"
        >
          {name}
        </Link>
        <span>
          {money(price)}
          {condition && `, ${condition.toLowerCase()}`}
        </span>
        {canShop && (
          <Button
            disabled={!!refused}
            onClick={onAdd}
            aria-label={refused ? undefined : `Add ${name} to bag`}
            className="mt-auto mb-5 min-h-11! bg-[#15181a]! text-white! hover:bg-[#15181a]/85!"
          >
            {refused ?? (inBag ? `In bag, ${inBag}` : "Add to bag")}
          </Button>
        )}
      </div>
    </m.li>
  );
}
