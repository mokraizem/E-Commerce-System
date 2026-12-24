"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import dynamic from "next/dynamic";
import Image from "next/image";
import { type Ref, useState } from "react";
import { Button } from "@/components/button";
import { PRODUCT_DRAG_TYPE } from "@/components/product-card";
import { type BagItem, useBag } from "@/lib/bag";
import { arrival, type Product, plural, withFinish } from "@/lib/market";
import { useSignInWindow } from "@/lib/sign-in-window";

const Amount = dynamic(() => import("@/components/amount"), { ssr: false });

const spring = { type: "spring", bounce: 0.28, duration: 0.55 } as const;

type Props = { products: Product[]; signedIn: boolean };

/** The visitor's real bag, packed by shop. */
export function Parcels({ products, signedIn }: Props) {
  const { items, dragged, add, take, empty } = useBag();
  const openSignIn = useSignInWindow((w) => w.open);
  const [paying, setPaying] = useState(false);

  const parcels = Object.values(
    Object.groupBy(items, (i) => i.product.shop.id),
  ).filter((p) => p !== undefined);
  const goods = items.reduce((sum, i) => sum + i.product.price * i.count, 0);
  const fees = parcels.map(([first]) => first?.product.shop.delivery);
  const delivery = fees.reduce<number>((sum, fee) => sum + (fee ?? 0), 0);
  const isFull = !fees.includes(undefined);

  return (
    <section
      aria-label="One bag, several parcels"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(PRODUCT_DRAG_TYPE))
          event.preventDefault();
      }}
      onDrop={(event) => {
        event.preventDefault();
        add(dragged);
      }}
      className="overflow-hidden bg-[#1f46a3] pt-22 pb-18 text-white [--color-focus:#ffce1f]"
    >
      <div className="page-width">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <h2 className="max-w-[14ch] text-title text-balance">
            Fill one bag, get a parcel from each shop
          </h2>
          <p className="max-w-[42ch]">
            <span className="pointer-coarse:hidden">
              Drag things in, or press them. They sort themselves by shop, so
              you can see what travels together. Double-click one to take it
              out.
            </span>
            <span className="pointer-fine:hidden">
              Press things to put them in. They sort themselves by shop, so you
              can see what travels together. Press again to take them out.
            </span>
          </p>
        </div>
        <ul className="mt-8 flex flex-wrap gap-2">
          {products.map((product) => {
            const { id, name, image, size, shop } = product;
            const on = items.some((i) => i.product.id === id);
            return (
              <li key={id}>
                <button
                  type="button"
                  draggable
                  aria-pressed={on}
                  aria-label={`${name}, ${shop.name}`}
                  title={`${name}, ${shop.name}`}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(PRODUCT_DRAG_TYPE, name);
                    useBag.setState({ dragged: product });
                  }}
                  onClick={() => (on ? take(id) : add(product))}
                  className="grid size-21 cursor-grab place-items-center overflow-hidden rounded-3xl bg-white transition duration-300 ease-settle hover:-translate-y-1.5 active:scale-92 aria-pressed:opacity-40 max-sm:size-18"
                >
                  {image && (
                    <Image
                      src={image}
                      alt=""
                      width={168}
                      height={168}
                      draggable={false}
                      className={
                        size
                          ? "size-16 object-contain max-sm:size-13"
                          : "size-full object-cover"
                      }
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-8 flex min-h-80 flex-wrap items-end gap-x-6 gap-y-8">
          <AnimatePresence mode="popLayout">
            {parcels.map((parcel) => (
              <Parcel
                key={parcel[0]?.product.shop.id}
                items={parcel}
                onTake={take}
              />
            ))}
            {!parcels.length && (
              <m.p
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="self-center text-lead font-semibold"
              >
                Nothing packed yet. Press a product above.
              </m.p>
            )}
          </AnimatePresence>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-x-[0.3em] text-[clamp(24px,3vw,36px)] leading-[1.2] font-bold tracking-[-0.02em]">
            {parcels.length ? (
              <>
                <span>{plural(parcels.length, "parcel")},</span>
                <Amount value={goods + delivery} label="Bag total" />
                <span>{isFull ? "with delivery" : "plus delivery"}</span>
              </>
            ) : (
              "Your bag is empty"
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!items.length}
              onClick={empty}
              className="min-h-14 bg-white/16! text-white! hover:bg-white/28!"
            >
              Empty the bag
            </Button>
            <Button
              disabled={!items.length}
              onClick={() => (signedIn ? setPaying(true) : openSignIn())}
              className="min-h-14 bg-white! px-7 text-[19px] text-[#15181a]! hover:bg-white/85!"
            >
              Check out
            </Button>
          </div>
        </div>
        {paying && signedIn && items.length > 0 && (
          <p role="status" className="mt-3">
            You are signed in and can pay. The checkout itself comes in a later
            step.
          </p>
        )}
      </div>
    </section>
  );
}

type ParcelProps = { items: BagItem[]; onTake: (id: string) => void };

/** An open box with what one shop sends. */
function Parcel({
  items,
  onTake,
  ref,
}: ParcelProps & { ref?: Ref<HTMLDivElement> }) {
  const shop = items[0]?.product.shop;
  if (!shop) return null;
  return (
    <m.section
      ref={ref}
      layout
      aria-label={`Parcel from ${shop.name}`}
      initial={{ opacity: 0, y: 60 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={spring}
      className="flex max-w-105 min-w-0 flex-[1_1_260px] flex-col justify-end"
    >
      <div className="flex min-h-47 items-end justify-center gap-3.5 px-4">
        <AnimatePresence mode="popLayout">
          {items.slice(0, 5).map(({ product, count }) => (
            <m.span
              key={product.id}
              layout
              initial={{ y: -130, opacity: 0, rotate: -8 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              exit={{ y: -130, opacity: 0 }}
              transition={spring}
              onDoubleClick={() => onTake(product.id)}
              title="Double-click to take it out"
              className="relative min-w-0 max-w-[46%] cursor-pointer"
            >
              {product.image && (
                <Image
                  src={product.image}
                  alt={withFinish(product)}
                  width={320}
                  height={320}
                  draggable={false}
                  // Bigger things look bigger, but nothing gets too small to press.
                  style={
                    product.size && {
                      height: Math.min(180, 50 + product.size.height * 2.8),
                    }
                  }
                  className={
                    product.size
                      ? "w-auto max-w-full object-contain object-bottom"
                      : "mb-3 aspect-square w-32 rounded-card-inner object-cover"
                  }
                />
              )}
              {count > 1 && (
                <span className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full bg-[#15181a] text-small font-bold text-white">
                  {count}
                </span>
              )}
            </m.span>
          ))}
        </AnimatePresence>
      </div>
      <div className="relative rounded-t-[4px] rounded-b-xl border-t-12 border-[#e0b685] bg-[#cf9f6b] px-5 pt-5 pb-5.5 text-[#1b1207]">
        {/* The shop's own tape. */}
        <span
          aria-hidden="true"
          className="absolute -top-3 right-7 bottom-0 w-8.5"
          style={{ background: shop.dot }}
        />
        <strong className="block pr-15 text-lead leading-[1.2] wrap-anywhere">
          {shop.name}
        </strong>
        <span className="block pr-15">
          {shop.arrives !== undefined
            ? arrival(shop.arrives)
            : plural(items.length, "product")}
        </span>
      </div>
    </m.section>
  );
}
