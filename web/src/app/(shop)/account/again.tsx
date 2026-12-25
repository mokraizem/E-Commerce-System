"use client";

import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Button } from "@/components/button";
import { PRODUCT_DRAG_TYPE } from "@/components/product-card";
import { countOf, useBag } from "@/lib/bag";
import { money, type Product, productPath, withFinish } from "@/lib/market";
import { PRINT_CM } from "@/lib/stalls";

/** What someone had before, at true size, to drag onto the bag. */
export function Again({ products }: { products: Product[] }) {
  const { items, add } = useBag();
  if (!products.length) return null;
  return (
    <section aria-label="Buy it again" className="page-width pt-20">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-title">Buy it again</h2>
        <p className="max-w-[40ch]">
          <span className="pointer-coarse:hidden">
            Drag something onto the bag at the top, or press its button.
          </span>
          <span className="pointer-fine:hidden">
            Press a button to put it in your bag.
          </span>
        </p>
      </div>
      <ul className="mt-6 flex flex-wrap items-end justify-start gap-x-[calc(var(--cm)*4)] gap-y-8 [--cm:11px] max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:[--cm:8px]">
        {products.map((product) => {
          const { id, image, size, price } = product;
          const name = withFinish(product);
          const inBag = countOf(items, id);
          return (
            <li
              key={id}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData(PRODUCT_DRAG_TYPE, name);
                event.dataTransfer.effectAllowed = "copy";
                useBag.setState({ dragged: product });
              }}
              style={
                {
                  "--w": size?.width ?? PRINT_CM,
                  "--h": size?.height ?? PRINT_CM,
                } as CSSProperties
              }
              className="group max-w-45 min-w-32 text-center max-md:max-w-none max-md:min-w-0 pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing"
            >
              <Link href={productPath(product)} draggable={false}>
                <Image
                  src={image}
                  alt=""
                  width={400}
                  height={400}
                  draggable={false}
                  className={`mx-auto max-h-80 w-[calc(var(--cm)*var(--w))] max-w-full transition-transform duration-350 ease-settle group-hover:-translate-y-3.5 ${size ? "object-contain" : "aspect-square rounded-card-inner object-cover"}`}
                />
                <strong className="mt-3.5 block leading-[1.3] wrap-anywhere">
                  {name}
                </strong>
              </Link>
              <Button
                look="quiet"
                aria-label={`Add ${name} to bag`}
                onClick={() => add(product)}
                className="mt-1.5"
              >
                {inBag ? `In bag, ${inBag}` : `Add, ${money(price)}`}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
