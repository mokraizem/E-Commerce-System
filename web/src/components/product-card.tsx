import Image from "next/image";
import type { CSSProperties } from "react";
import type { Product } from "@/lib/samples";
import { Button } from "./button";

/** The drag data type the bag accepts. */
export const PRODUCT_DRAG_TYPE = "application/x-market-product";

type Props = { product: Product; inBag: number; onAdd: () => void };

export function ProductCard({ product, inBag, onAdd }: Props) {
  const { id, name, price, image, shop } = product;
  return (
    // Dragging is an extra. The button does the same job for keyboard and touch.
    <article
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(PRODUCT_DRAG_TYPE, id);
        event.dataTransfer.effectAllowed = "copy";
      }}
      style={
        {
          "--tint": `light-dark(${shop.tint}, color-mix(in srgb, ${shop.color} 34%, var(--color-paper)))`,
          "--shop": shop.color,
        } as CSSProperties
      }
      className="group flex cursor-grab flex-col active:cursor-grabbing"
    >
      <div className="flex h-72 items-end justify-center rounded-card bg-(--tint) p-6 transition-colors duration-300 group-hover:bg-(--shop) contrast-more:border contrast-more:border-ink">
        <Image
          src={image}
          alt=""
          draggable={false}
          className="h-auto max-h-58 w-auto max-w-[88%] transition-transform duration-300 ease-settle group-hover:-translate-y-2"
        />
      </div>
      <div className="mt-3 flex justify-between gap-3 font-semibold">
        <h3>{name}</h3>
        <span>${price}</span>
      </div>
      <p className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="size-3 flex-none rounded-full"
          style={{ background: shop.dot }}
        />
        {shop.name}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-muted">{shop.days} days</span>
        <Button look="quiet" onClick={onAdd} aria-label={`Add ${name} to bag`}>
          {inBag ? `In bag, ${inBag}` : "Add to bag"}
        </Button>
      </div>
    </article>
  );
}
