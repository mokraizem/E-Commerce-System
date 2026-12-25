"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { TrueSize } from "@/components/true-size";
import { countOf, useBag } from "@/lib/bag";
import { useCanShop } from "@/lib/can-shop";
import {
  money,
  type Offer,
  type Product,
  type ProductPage,
  productPath,
  stateOf,
  totalOf,
  whyNot,
} from "@/lib/market";
import { paintOf } from "@/lib/stalls";
import { prefersReducedMotion } from "@/motion/reduced-motion";
import { useDragScroll } from "@/motion/use-drag-scroll";
import { Buy } from "./buy";
import { LookAround } from "./look-around";
import { Offers } from "./offers";
import { Parts } from "./parts";
import { Photos } from "./photos";
import type { Turn } from "./product-3d";

const Product3D = dynamic(() => import("./product-3d"), { ssr: false });

type Props = {
  page: ProductPage;
  /** From the address: the handle of a shop, and a finish. */
  shop?: string;
  finish?: string;
  /** A customer is signed in. */
  canPay: boolean;
};

const canBuyFirst = (a: Offer, b: Offer) =>
  Number(!!whyNot(a)) - Number(!!whyNot(b));

export function ProductDetails({ page, shop, finish, canPay }: Props) {
  const { name, caption, about, variants, offers, images, model, parts } = page;
  const from = (id?: string, handle?: string) =>
    offers.find((o) => o.variant === id && o.shop.handle === handle);
  const [variant, setVariant] = useState(
    () =>
      variants.find((v) => v.name === finish) ??
      variants.find((v) => from(v.id, shop)) ??
      variants[0],
  );
  const [chosen, setChosen] = useState(shop);
  const [hovered, setHovered] = useState<typeof variant>();
  const [live, setLive] = useState(false);
  const turn = useRef<Turn>(null);
  const compare = useRef<HTMLDivElement>(null);

  const here = offers.filter((o) => o.variant === variant?.id);
  // A shop that doesn't have this finish makes place for the lowest total.
  const offer =
    from(variant?.id, chosen) ??
    here.toSorted((a, b) => canBuyFirst(a, b) || totalOf(a) - totalOf(b))[0];
  if (!variant || !offer) return null;

  const shown = hovered ?? variant;
  const hasFinishes = variants.length > 1;
  const paint = paintOf(offer.shop);
  const more = page.more.filter((p) => p.shop.id === offer.shop.id).slice(0, 8);

  return (
    <>
      <section
        aria-label={name}
        style={{
          ...paint,
          background: shown.backdrop ?? offer.shop.color,
          color: readableOn(shown.backdrop ?? offer.shop.color),
        }}
        className="overflow-hidden pt-22 pb-10 transition-colors duration-500"
      >
        <div className="page-width flex flex-wrap items-center gap-x-12 gap-y-6">
          <div className="flex grow-999 basis-120 flex-col items-center max-sm:basis-full">
            {offer.size ? (
              <>
                <div className="relative aspect-square w-full max-w-155 max-sm:max-h-[58svh]">
                  <span
                    className={`absolute inset-[12%] ${live ? "opacity-0" : ""}`}
                  >
                    {shown.image && (
                      <Image
                        src={shown.image}
                        alt={live ? "" : name}
                        fill
                        priority
                        sizes="(width >= 768px) 560px, 90vw"
                        draggable={false}
                        className="object-contain"
                      />
                    )}
                  </span>
                  {model && (
                    <Product3D
                      model={model}
                      label={`${name}${hasFinishes ? `, ${shown.name.toLowerCase()}` : ""}. Drag to turn.`}
                      color={shown.color}
                      live={live}
                      onLive={setLive}
                      turn={turn}
                    />
                  )}
                </div>
                {live && (
                  <div className="flex items-center gap-2">
                    <Round
                      label="Turn left"
                      path="M11 4L6 9l5 5"
                      onClick={() => turn.current?.by(-1)}
                    />
                    <span className="text-small">
                      Drag to turn, double-click to reset
                    </span>
                    <Round
                      label="Turn right"
                      path="M7 4l5 5-5 5"
                      onClick={() => turn.current?.by(1)}
                    />
                  </div>
                )}
              </>
            ) : (
              <Photos
                key={hasFinishes ? shown.id : "all"}
                images={hasFinishes ? [shown.image] : images}
                name={name}
              />
            )}
          </div>
          <div className="flex flex-[1_1_360px] flex-col gap-5 rounded-sheet bg-paper p-7 text-ink max-sm:basis-full max-sm:p-5">
            <h1 className="text-[44px] leading-none font-extrabold tracking-[-0.03em] text-balance wrap-anywhere">
              {name}
            </h1>
            {caption && (
              <p className="-mt-2 text-lead font-semibold text-pretty wrap-anywhere">
                {caption}
              </p>
            )}
            <p className="whitespace-pre-line">{about}</p>
            {hasFinishes && (
              // biome-ignore lint/a11y/useSemanticElements: a row of toggles, not form fields
              <div
                role="group"
                aria-label="Finish"
                className="flex flex-wrap gap-2"
              >
                {variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={v === variant}
                    onClick={() => setVariant(v)}
                    onPointerEnter={({ pointerType }) =>
                      pointerType === "mouse" && setHovered(v)
                    }
                    onPointerLeave={() => setHovered(undefined)}
                    className="inline-flex min-h-11 items-center gap-2.5 rounded-full bg-fill pr-4 pl-2.5 font-semibold transition hover:bg-ink/16 active:scale-97 aria-pressed:shadow-[inset_0_0_0_2px_var(--color-ink)]"
                  >
                    <span
                      className="size-6 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.2)]"
                      style={{ background: v.color }}
                    />
                    {v.name}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-3.5 rounded-sheet-inner bg-(--tint) p-3.5 leading-[1.3] transition-colors duration-300">
              <span
                aria-hidden="true"
                className="size-4 flex-none rounded-full"
                style={{ background: offer.shop.dot }}
              />
              <p>
                Sold by{" "}
                <Link
                  href={`/shops/${offer.shop.handle}`}
                  className="font-bold underline underline-offset-2"
                >
                  {offer.shop.name}
                </Link>
                <br />
                {stateOf(offer)}
              </p>
            </div>
            <Buy key={offer.id} offer={offer} canPay={canPay} />
            {here.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  compare.current?.scrollIntoView({
                    behavior: prefersReducedMotion() ? "auto" : "smooth",
                  })
                }
                className="min-h-11 self-start underline underline-offset-3"
              >
                Compare {here.length} shops that sell this
              </button>
            )}
          </div>
        </div>
      </section>
      {model && (
        <div style={paint}>
          <LookAround
            model={model}
            name={hasFinishes ? `${name}, ${variant.name.toLowerCase()}` : name}
            color={variant.color}
          />
        </div>
      )}
      {here.length > 1 && (
        <div ref={compare} className="scroll-mt-4">
          <Offers
            offers={here}
            chosen={offer}
            onChoose={(o) => setChosen(o.shop.handle)}
          />
        </div>
      )}
      {parts.length > 0 && (
        <Parts
          parts={parts}
          model={model}
          color={variant.color}
          image={variant.image}
          name={name}
        />
      )}
      {more.length > 0 && <SameParcel key={offer.shop.id} products={more} />}
    </>
  );
}

/** Black or white, whichever can be read on this colour. */
function readableOn(hex: string) {
  const [r = 0, g = 0, b = 0] = (hex.match(/[0-9a-f]{2}/gi) ?? []).map(
    (part) => (Number.parseInt(part, 16) / 255) ** 2.2,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? "#15181a" : "#ffffff";
}

type RoundProps = { label: string; path: string; onClick: () => void };

function Round({ label, path, onClick }: RoundProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full bg-[rgb(127_127_127/0.22)] transition hover:bg-[rgb(127_127_127/0.4)] active:scale-94"
    >
      <svg viewBox="0 0 18 18" aria-hidden="true" className="size-4.5">
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

/** Other things from the same shop at true size. Delivery is paid once per shop. */
function SameParcel({ products }: { products: Product[] }) {
  const { items, add } = useBag();
  const canShop = useCanShop();
  const router = useRouter();
  const row = useRef<HTMLUListElement>(null);
  useDragScroll(row);
  return (
    <section aria-label="Same parcel" className="py-22">
      <div className="page-width">
        <h2 className="max-w-[18ch] text-title text-balance">
          {canShop
            ? "Add to the same parcel, no extra delivery"
            : "More from this shop"}
        </h2>
      </div>
      <ul
        ref={row}
        aria-label="From the same shop, scrolls sideways"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the arrow keys need to reach it
        tabIndex={0}
        className="page-width mt-4 flex scrollbar-none items-end gap-[calc(var(--cm)*4)] overflow-x-auto pt-6 pb-2 select-none [--cm:13px] max-md:[--cm:9px]"
      >
        {products.map((product) => {
          const inBag = countOf(items, product.id);
          return (
            <li key={product.id} className="flex-none">
              <button
                type="button"
                disabled={canShop && !!whyNot(product)}
                onClick={() =>
                  canShop ? add(product) : router.push(productPath(product))
                }
                className="group block text-left disabled:opacity-60"
              >
                <span className="block transition-transform duration-300 ease-settle group-hover:-translate-y-3.5 group-active:translate-y-0">
                  <TrueSize product={product} />
                </span>
                <span className="mt-3 block max-w-50 min-w-28 font-semibold">
                  {product.name}
                </span>
                {whyNot(product) ??
                  (inBag
                    ? `In bag, ${inBag}`
                    : `${canShop ? "Add for " : ""}${money(product.price)}`)}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
