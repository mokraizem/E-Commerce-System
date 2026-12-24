"use client";

import { ProductCard } from "@/components/product-card";
import { countOf, useBag } from "@/lib/bag";
import type { Product } from "@/lib/samples";

export function Goods({ products }: { products: Product[] }) {
  const { items, add } = useBag();
  return (
    <section aria-label="On the counter" className="page-width py-18">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-title">On the counter</h2>
        <p className="max-w-[40ch]">
          {products.length
            ? "Drag something onto the bag, or press its button."
            : "Nothing is on sale yet."}
        </p>
      </div>
      <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(min(250px,100%),1fr))] gap-x-6 gap-y-10">
        {products.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            inBag={countOf(items, p.id)}
            onAdd={() => add(p)}
          />
        ))}
      </div>
    </section>
  );
}
