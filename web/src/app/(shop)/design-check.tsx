"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { Near } from "@/components/near";
import { ProductCard } from "@/components/product-card";
import { TextField } from "@/components/text-field";
import { countItems, countOf, useBag } from "@/lib/bag";
import { products, shops } from "@/lib/samples";
import { useSignInWindow } from "@/lib/sign-in-window";
import { useFlip } from "@/motion/use-flip";

const Amount = dynamic(() => import("@/components/amount"), { ssr: false });

// Temporary page. It shows the design system in use until the real home page replaces it.
type Props = {
  signedIn: boolean;
  /** Shops from the backend that are open. */
  open: { name: string; handle: string }[];
};

export function DesignCheck({ signedIn, open }: Props) {
  const { items: bag, add, empty } = useBag();
  const openSignIn = useSignInWindow((w) => w.open);
  const [paying, setPaying] = useState(false);
  const [shopId, setShopId] = useState<string>();
  const [sign, setSign] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const flip = useFlip(grid);

  const shop = shops.find((s) => s.id === shopId);
  const shown = shop ? products.filter((p) => p.shop === shop) : products;
  const count = countItems(bag);

  const total = bag.reduce((sum, i) => sum + i.product.price * i.count, 0);

  return (
    <main>
      <section
        aria-label="Shop colours"
        style={
          shop ? { background: shop.color, color: shop.onColor } : undefined
        }
        className="bg-sky pt-28 pb-12 transition-colors duration-300"
      >
        <div className="page-width">
          <h1 className="text-display text-balance">
            {sign || shop?.name || "Six shops, one market"}
          </h1>
          <p className="mt-4 text-lead">
            {shop?.sells ?? "Pick a shop and the page takes its colours."}
          </p>
          {open.length > 0 && (
            <p className="mt-5 flex flex-wrap items-center gap-2 text-ink">
              {open.map(({ name, handle }) => (
                <Link
                  key={handle}
                  href={`/shops/${handle}`}
                  className="inline-flex min-h-12 items-center rounded-full bg-raised px-6 font-semibold transition hover:bg-ink hover:text-paper"
                >
                  Visit {name}
                </Link>
              ))}
            </p>
          )}
        </div>
      </section>

      <section aria-label="Products" className="page-width py-12">
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a flex row in every browser */}
        <div role="group" aria-label="Shop" className="flex flex-wrap gap-2">
          <Chip
            pressed={!shop}
            onPress={() => flip(() => setShopId(undefined))}
          >
            Every shop
          </Chip>
          {shops.map((s) => (
            <Chip
              key={s.id}
              shop={s}
              pressed={s === shop}
              onPress={() => flip(() => setShopId(s.id))}
            >
              {s.name}
            </Chip>
          ))}
        </div>
        <p className="mt-6">
          Drag a product onto the bag, or press its button.
        </p>
        <div
          ref={grid}
          className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(250px,100%),1fr))] gap-x-6 gap-y-10"
        >
          {shown.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              inBag={countOf(bag, p.id)}
              onAdd={() => add(p)}
            />
          ))}
        </div>
        <Near className="mt-10 min-h-14 text-title">
          <Amount value={total} label="Bag total" />
        </Near>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={count === 0}
            onClick={() => (signedIn ? setPaying(true) : openSignIn())}
          >
            Check out
          </Button>
          <Button look="quiet" disabled={count === 0} onClick={empty}>
            Empty the bag
          </Button>
        </div>
        {paying && signedIn && (
          <p role="status" className="mt-3">
            You are signed in and can pay. The checkout itself comes in a later
            step.
          </p>
        )}
      </section>

      <section aria-label="Shop sign" className="bg-pavement py-16">
        <div className="page-width">
          <h2 className="text-title text-balance">Try a shop name</h2>
          <p className="mt-3 max-w-[60ch]">
            Type a name to see it in the headline at the top of the page.
          </p>
          <TextField
            label="Shop name"
            maxLength={24}
            value={sign}
            onChange={(event) => setSign(event.target.value)}
            className="mt-6 max-w-105"
          />
        </div>
      </section>
    </main>
  );
}
