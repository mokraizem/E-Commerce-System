"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";
import { PRODUCT_DRAG_TYPE } from "@/components/product-card";
import {
  type BagItem,
  canHaveMore,
  type Parcel,
  problemOf,
  useBag,
} from "@/lib/bag";
import {
  arrival,
  dollars,
  type Product,
  plural,
  productPath,
  whyNot,
  withFinish,
} from "@/lib/market";
import { paintOf } from "@/lib/stalls";
import { deliveryOf, onTotal, Total } from "./total";

const spring = { type: "spring", bounce: 0.2, duration: 0.45 } as const;
/** How far something has to be swiped aside to save it for later, in px. */
const ASIDE = 110;

type Props = {
  parcels: Parcel[];
  later: Product[];
  isReady: boolean;
  onPay: () => void;
};

/** Everything in the bag, sorted by the shop that sends it. */
export function Contents({ parcels, later, isReady, onPay }: Props) {
  const putBack = useBag((bag) => bag.putBack);
  return (
    <div className="flex flex-wrap items-start gap-x-16 gap-y-10">
      <section
        aria-label="In your bag"
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes(PRODUCT_DRAG_TYPE))
            event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          const { dragged } = useBag.getState();
          if (dragged) putBack(dragged.id);
        }}
        className="flex min-w-0 flex-[999_1_560px] flex-col gap-9 max-sm:basis-full"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {parcels.map((parcel) => (
            <m.div
              key={parcel.shop.id}
              layout="position"
              exit={{ opacity: 0 }}
              transition={spring}
            >
              <ShopParcel parcel={parcel} />
            </m.div>
          ))}
        </AnimatePresence>
        {!parcels.length && (
          <p className="text-lead">
            Your bag is empty.{" "}
            <Link href="/browse" className="underline underline-offset-3">
              See all products
            </Link>
          </p>
        )}
        <Saved later={later} />
      </section>
      {parcels.length > 0 && (
        <Total
          label="Total"
          parcels={parcels}
          below={
            <>
              <Button disabled={!isReady} onClick={onPay} className={onTotal}>
                Check out
              </Button>
              {!isReady && (
                <p className="mt-3">
                  Something in your bag can't be ordered as it is. Look at the
                  notes next to it.
                </p>
              )}
            </>
          }
        >
          <ul>
            {parcels.map(({ shop, goods }) => (
              <li key={shop.id} className="flex justify-between gap-3 py-1">
                <span className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="size-3 flex-none rounded-full"
                    style={{ background: shop.dot }}
                  />
                  {shop.name}
                </span>
                <span>{dollars(goods)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between gap-3 border-t border-white/25 pt-3">
            <span>Delivery, {plural(parcels.length, "parcel")}</span>
            <span>{dollars(deliveryOf(parcels))}</span>
          </p>
        </Total>
      )}
    </div>
  );
}

function ShopParcel({ parcel: { shop, items } }: { parcel: Parcel }) {
  return (
    <section
      aria-label={shop.name}
      style={paintOf(shop)}
      className="overflow-hidden rounded-[20px] bg-(--tint)"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-(--shop) px-5 py-2 text-(--on-shop)">
        <h2 className="text-lead font-bold">
          <Link
            href={`/shops/${shop.handle}`}
            draggable={false}
            className="inline-flex min-h-11 items-center hover:underline"
          >
            {shop.name}
          </Link>
        </h2>
        {shop.arrives !== undefined && <span>{arrival(shop.arrives)}</span>}
      </div>
      <div className="px-5 pt-1 pb-3">
        <ul>
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <Item key={item.product.id} item={item} />
            ))}
          </AnimatePresence>
        </ul>
        <p className={shop.delivery === undefined ? "font-semibold" : ""}>
          {shop.delivery === undefined
            ? "This shop doesn't deliver yet. Save its things for later to order the rest."
            : shop.delivery
              ? `Delivery from this shop, ${dollars(shop.delivery)}`
              : "This shop delivers for free"}
        </p>
      </div>
    </section>
  );
}

const round = "w-11 px-0! disabled:opacity-35";

function Item({ item }: { item: BagItem }) {
  const { product, count, was, gone } = item;
  const { id, image, size, price, stock } = product;
  const { setCount, keep } = useBag();
  // A mouse drags it to another place. A finger swipes it aside.
  const [isTouch, setTouch] = useState(false);
  useEffect(() => setTouch(matchMedia("(pointer: coarse)").matches), []);
  const name = withFinish(product);
  const problem = problemOf(item);
  const isOut = gone || !!whyNot(product);

  return (
    <m.li
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="overflow-hidden"
    >
      <m.div
        drag={isTouch && "x"}
        dragDirectionLock
        dragSnapToOrigin
        dragElastic={0.9}
        dragConstraints={{ left: 0, right: 0 }}
        onDragEnd={(_, { offset }) => Math.abs(offset.x) > ASIDE && keep(id)}
      >
        {/* biome-ignore lint/a11y/noStaticElementInteractions: "Save for later" does the same */}
        <div
          draggable={!isTouch}
          onDragStart={(event) => {
            event.dataTransfer.setData(PRODUCT_DRAG_TYPE, name);
            useBag.setState({ dragged: product });
          }}
          className="group flex flex-wrap items-center gap-x-5 gap-y-3 py-3.5 pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing"
        >
          <span
            className={`grid size-21 flex-none place-items-center ${isOut ? "opacity-45" : ""}`}
          >
            {image && (
              <Image
                src={image}
                alt=""
                width={168}
                height={168}
                draggable={false}
                className={`transition-transform duration-300 ease-settle group-hover:-translate-y-1 ${size ? "size-21 object-contain" : "size-20 rounded-card-inner object-cover"}`}
              />
            )}
          </span>
          <div className="min-w-0 flex-[1_1_160px]">
            <h3 className="text-[19px] leading-tight font-bold wrap-anywhere">
              <Link
                href={productPath(product)}
                draggable={false}
                className="hover:underline"
              >
                {name}
              </Link>
            </h3>
            <p>
              {dollars(price)}
              {count > 1 && `, ${dollars(price * count)} together`}
            </p>
            {(problem || was !== undefined) && (
              <p role="status" className="font-semibold">
                {problem ??
                  `The price changed from ${dollars(was ?? price)} to ${dollars(price)}.`}
              </p>
            )}
            <button
              type="button"
              onClick={() => keep(id)}
              className="min-h-11 underline underline-offset-3"
            >
              Save for later
            </button>
          </div>
          {isOut ? (
            <Button look="quiet" onClick={() => setCount(id, 0)}>
              Take it out
            </Button>
          ) : problem ? (
            <Button look="quiet" onClick={() => setCount(id, stock ?? 1)}>
              Take {stock}
            </Button>
          ) : (
            // biome-ignore lint/a11y/useSemanticElements: a fieldset would need a visible legend
            <div
              role="group"
              aria-label={`How many of ${name}`}
              className="flex items-center gap-1"
            >
              <Button
                look="quiet"
                aria-label="One fewer"
                onClick={() => setCount(id, count - 1)}
                className={round}
              >
                −
              </Button>
              <span className="min-w-8 text-center font-semibold tabular-nums">
                <m.span
                  key={count}
                  initial={{ y: -10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="inline-block"
                >
                  {count}
                </m.span>
              </span>
              <Button
                look="quiet"
                aria-label="One more"
                disabled={!canHaveMore(item)}
                onClick={() => setCount(id, count + 1)}
                className={round}
              >
                +
              </Button>
            </div>
          )}
        </div>
      </m.div>
    </m.li>
  );
}

/** A place beside the bag for what somebody isn't sure about. */
function Saved({ later }: { later: Product[] }) {
  const { keep, putBack } = useBag();
  const [over, setOver] = useState(false);
  return (
    <section
      aria-label="Saved for later"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(PRODUCT_DRAG_TYPE)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation(); // the bag around it would put it back
        setOver(false);
        const { dragged } = useBag.getState();
        if (dragged) keep(dragged.id);
      }}
      className={`rounded-card px-6 py-5 transition duration-300 ease-settle ${over ? "scale-102 bg-ink/16" : "bg-fill"}`}
    >
      <h2 className="font-bold">Saved for later</h2>
      <p className="mt-1">
        <span className="pointer-coarse:hidden">
          Drag something here to keep it without buying it.
        </span>
        <span className="pointer-fine:hidden">
          Swipe something out of your bag to keep it here without buying it.
        </span>
      </p>
      <ul className="flex flex-wrap gap-2 [&:not(:empty)]:mt-3">
        <AnimatePresence initial={false} mode="popLayout">
          {later.map((product) => (
            <m.li
              key={product.id}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={spring}
            >
              <button
                type="button"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData(PRODUCT_DRAG_TYPE, product.name);
                  useBag.setState({ dragged: product });
                }}
                onClick={() => putBack(product.id)}
                className="flex min-h-14 items-center gap-2.5 rounded-full bg-white py-1.5 pr-5 pl-3 text-left font-semibold text-[#15181a] transition hover:bg-white/80 active:scale-97"
              >
                {product.image && (
                  <Image
                    src={product.image}
                    alt=""
                    width={80}
                    height={80}
                    draggable={false}
                    className={
                      product.size
                        ? "size-10 object-contain"
                        : "size-10 rounded-full object-cover"
                    }
                  />
                )}
                Put back: {withFinish(product)}
              </button>
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
