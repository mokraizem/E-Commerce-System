import Image from "next/image";
import type { CSSProperties } from "react";
import { useBag } from "@/lib/bag";
import { type Product, plural } from "@/lib/market";
import { Button } from "./button";

/** The drag data type the bag accepts. */
export const PRODUCT_DRAG_TYPE = "application/x-market-product";

type Props = { product: Product; inBag: number; onAdd: () => void };

export function ProductCard({ product, inBag, onAdd }: Props) {
  const { name, price, image, shop } = product;
  return (
    // Dragging is an extra. The button does the same job for keyboard and touch.
    <article
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(PRODUCT_DRAG_TYPE, name);
        useBag.setState({ dragged: product });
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
      <div className="relative flex h-72 items-end overflow-hidden justify-center rounded-card bg-(--tint) p-6 transition-colors duration-300 group-hover:bg-(--shop) contrast-more:border contrast-more:border-ink">
        {!image ? null : !product.size ? (
          <Image
            src={image}
            alt=""
            fill
            sizes="(width >= 640px) 400px, 100vw"
            draggable={false}
            className="object-cover transition-transform duration-500 ease-settle group-hover:scale-104"
          />
        ) : (
          <Image
            src={image}
            alt=""
            width={400}
            height={400}
            draggable={false}
            className="h-auto max-h-58 w-auto max-w-[88%] transition-transform duration-300 ease-settle group-hover:-translate-y-2"
          />
        )}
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
        <span className="text-muted">
          {shop.arrives && `Arrives in ${plural(shop.arrives, "day")}`}
        </span>
        <Button look="quiet" onClick={onAdd} aria-label={`Add ${name} to bag`}>
          {inBag ? `In bag, ${inBag}` : "Add to bag"}
        </Button>
      </div>
    </article>
  );
}
