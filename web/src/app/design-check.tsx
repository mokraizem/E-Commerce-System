"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { NavBar } from "@/components/nav-bar";
import { ProductCard } from "@/components/product-card";
import { TextField } from "@/components/text-field";
import { products, shops } from "@/lib/samples";

// Temporary page. It shows the design system in use until the real home page replaces it.
export function DesignCheck() {
  const [bag, setBag] = useState<Record<string, number>>({});
  const [shopId, setShopId] = useState<string>();
  const [sign, setSign] = useState("");

  const shop = shops.find((s) => s.id === shopId);
  const shown = shop ? products.filter((p) => p.shop === shop) : products;
  const count = Object.values(bag).reduce((sum, n) => sum + n, 0);

  function add(id: string) {
    if (!products.some((p) => p.id === id)) return;
    setBag((old) => ({ ...old, [id]: (old[id] ?? 0) + 1 }));
  }

  return (
    <div id="top">
      <NavBar bagCount={count} onDropProduct={add} />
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
          </div>
        </section>

        <section aria-label="Products" className="page-width py-12">
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a flex row in every browser */}
          <div role="group" aria-label="Shop" className="flex flex-wrap gap-2">
            <Chip pressed={!shop} onPress={() => setShopId(undefined)}>
              Every shop
            </Chip>
            {shops.map((s) => (
              <Chip
                key={s.id}
                shop={s}
                pressed={s === shop}
                onPress={() => setShopId(s.id)}
              >
                {s.name}
              </Chip>
            ))}
          </div>
          <p className="mt-6">
            Drag a product onto the bag, or press its button.
          </p>
          <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(250px,100%),1fr))] gap-x-6 gap-y-10">
            {shown.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                inBag={bag[p.id] ?? 0}
                onAdd={() => add(p.id)}
              />
            ))}
          </div>
          <Button
            className="mt-10"
            disabled={count === 0}
            onClick={() => setBag({})}
          >
            Empty the bag
          </Button>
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
    </div>
  );
}
