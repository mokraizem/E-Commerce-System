import Image from "next/image";
import Link from "next/link";
import { useBag } from "@/lib/bag";
import { useCanShop } from "@/lib/can-shop";
import {
  arrival,
  money,
  type Product,
  productPath,
  whyNot,
} from "@/lib/market";
import { paintOf } from "@/lib/stalls";
import { useInMiddle } from "@/motion/use-in-middle";
import { Button } from "./button";

/** The drag data type the bag accepts. */
export const PRODUCT_DRAG_TYPE = "application/x-market-product";

type Props = { product: Product; inBag: number; onAdd: () => void };

export function ProductCard({ product, inBag, onAdd }: Props) {
  const { name, caption, price, image, shop, condition } = product;
  const refused = whyNot(product);
  const canShop = useCanShop();
  const card = useInMiddle<HTMLLIElement>();
  return (
    // Dragging is an extra. The button does the same job for keyboard and touch.
    <li
      ref={card}
      draggable={canShop && !refused}
      onDragStart={(event) => {
        event.dataTransfer.setData(PRODUCT_DRAG_TYPE, name);
        useBag.setState({ dragged: product });
        event.dataTransfer.effectAllowed = "copy";
      }}
      style={paintOf(shop)}
      className={`group flex flex-col ${canShop ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <Link
        href={productPath(product)}
        draggable={false}
        aria-label={name}
        className="relative flex h-72 items-end justify-center overflow-hidden rounded-card bg-(--tint) p-6 transition-colors duration-300 group-hover:bg-(--shop) group-data-[active=true]:bg-(--shop) contrast-more:border contrast-more:border-ink"
      >
        {!image ? null : !product.size ? (
          <Image
            src={image}
            alt=""
            fill
            sizes="(width >= 640px) 400px, 100vw"
            draggable={false}
            className="object-cover transition-transform duration-500 ease-settle group-hover:scale-104 group-data-[active=true]:scale-104"
          />
        ) : (
          <Image
            src={image}
            alt=""
            width={400}
            height={400}
            draggable={false}
            className="h-auto max-h-58 w-auto max-w-[88%] transition-transform duration-300 ease-settle group-hover:-translate-y-2 group-data-[active=true]:-translate-y-2"
          />
        )}
        {condition && (
          <span className="absolute top-4 left-4 rounded-full bg-paper px-3 py-1 text-small font-semibold">
            {condition}
          </span>
        )}
      </Link>
      <div className="mt-3 flex justify-between gap-3 font-semibold">
        <h2>{name}</h2>
        <span>{money(price)}</span>
      </div>
      {caption && <p className="mt-0.5 text-muted text-pretty">{caption}</p>}
      <Link
        href={`/shops/${shop.handle}`}
        draggable={false}
        className="inline-flex min-h-11 items-center gap-2 self-start hover:underline"
      >
        <span
          aria-hidden="true"
          className="size-3 flex-none rounded-full"
          style={{ background: shop.dot }}
        />
        {shop.name}
      </Link>
      <div className="mt-auto flex items-center justify-between gap-2">
        <span className="text-muted">
          {shop.arrives !== undefined && arrival(shop.arrives)}
        </span>
        {canShop && (
          <Button
            look="quiet"
            disabled={!!refused}
            onClick={onAdd}
            aria-label={refused ? undefined : `Add ${name} to bag`}
          >
            {refused ?? (inBag ? `In bag, ${inBag}` : "Add to bag")}
          </Button>
        )}
      </div>
    </li>
  );
}
